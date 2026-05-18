/**
 * Content script — recording + player
 * IIFE prevents re-declaration on re-injection.
 */
import { buildSelector, waitForElement } from '../selector';
import type { Step, Walkthrough } from '../types';

(function miniApty() {
  const w = window as unknown as Record<string, unknown>;
  if (w['__miniApty__']) { chrome.runtime.connect({ name: 'content' }); return; }
  w['__miniApty__'] = true;

  // ── Port ───────────────────────────────────────────────────────────────────
  let port: chrome.runtime.Port | null = null;
  function getPort() {
    if (!port) { port = chrome.runtime.connect({ name: 'content' }); port.onDisconnect.addListener(() => { port = null; }); }
    return port;
  }
  function sendToPanel(msg: Record<string, unknown>) {
    try { getPort().postMessage(msg); } catch { chrome.runtime.sendMessage(msg).catch(() => {}); }
  }

  // ── State ──────────────────────────────────────────────────────────────────
  let recording = false;
  let wt: Walkthrough | null = null;
  let stepIdx = 0;
  let balloon: HTMLElement | null = null;
  let arrowEl: HTMLElement | null = null;
  let toolbar: HTMLElement | null = null;
  let host: HTMLElement | null = null;
  let shadow: ShadowRoot | null = null;
  let lastHover: Element | null = null;
  let capturedCount = 0;
  let currentTarget: Element | null = null;

  // ── Shadow DOM ─────────────────────────────────────────────────────────────
  function ensureShadow() {
    if (host && document.documentElement.contains(host)) return;
    host = document.createElement('div');
    host.id = '__mini-apty__';
    host.style.cssText = 'all:initial!important;position:fixed!important;top:0!important;left:0!important;width:0!important;height:0!important;z-index:2147483647!important;pointer-events:none!important;';
    document.documentElement.appendChild(host);
    shadow = host.attachShadow({ mode: 'open' });
    const s = document.createElement('style');
    s.textContent = `
      * { box-sizing:border-box; }

      /* Recording toolbar */
      .toolbar {
        all:initial; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
        position:fixed; top:12px; left:50%; transform:translateX(-50%);
        background:rgba(24,24,27,0.95); backdrop-filter:blur(8px);
        border:1px solid rgba(255,255,255,0.08); border-radius:100px;
        padding:7px 14px; display:flex; align-items:center; gap:10px;
        box-shadow:0 4px 20px rgba(0,0,0,0.3); pointer-events:all;
        z-index:2147483647; white-space:nowrap; user-select:none;
      }
      .t-dot { width:7px;height:7px;background:#ef4444;border-radius:50%;animation:blink 1.4s infinite;flex-shrink:0; }
      @keyframes blink { 0%,100%{opacity:1}50%{opacity:0.3} }
      .t-text { font-size:12px;font-weight:500;color:rgba(255,255,255,0.85); }
      .t-count { font-size:11px;color:rgba(255,255,255,0.4);background:rgba(255,255,255,0.07);padding:2px 7px;border-radius:100px; }
      .t-stop { all:initial;font-family:inherit;font-size:11px;font-weight:600;color:#fff;
                background:#ef4444;border:none;border-radius:100px;padding:4px 12px;cursor:pointer;pointer-events:all; }

      /* Step balloon */
      .balloon {
        all:initial; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
        position:fixed; background:#fff; border-radius:10px; width:280px;
        box-shadow:0 2px 8px rgba(0,0,0,0.08),0 16px 32px rgba(0,0,0,0.12);
        z-index:2147483647; pointer-events:all; overflow:hidden;
        animation:pop 0.18s ease;
      }
      @keyframes pop { from{opacity:0;transform:scale(0.95) translateY(4px)}to{opacity:1;transform:none} }

      /* Progress bar */
      .prog { height:2px; background:#f0f0f0; }
      .prog-fill { height:100%; background:#6366f1; transition:width 0.3s; }

      /* Header */
      .head { padding:10px 12px 0; display:flex; justify-content:space-between; align-items:center; }
      .step-badge {
        font-size:10px; font-weight:700; color:#6366f1;
        background:#eef2ff; padding:2px 8px; border-radius:100px;
        letter-spacing:0.04em; text-transform:uppercase;
      }
      .close-btn {
        all:initial; cursor:pointer; color:#d1d5db; font-size:14px;
        line-height:1; padding:2px 4px; pointer-events:all; border-radius:4px;
      }
      .close-btn:hover { color:#6b7280; background:#f9fafb; }

      /* Body */
      .body { padding:8px 12px 12px; }
      .step-title { font-size:11px; font-weight:500; color:#9ca3af; margin-bottom:4px; }
      .step-desc { font-size:13px; font-weight:400; color:#374151; line-height:1.55; margin-bottom:12px; }
      .step-desc-empty { font-size:13px; color:#d1d5db; font-style:italic; margin-bottom:12px; }

      /* Footer */
      .foot { display:flex; gap:6px; justify-content:flex-end; }
      .btn { all:initial; font-family:inherit; font-size:12px; font-weight:600;
             padding:6px 14px; border-radius:7px; cursor:pointer; pointer-events:all; }
      .btn-next { background:#6366f1; color:#fff; }
      .btn-next:hover { background:#4f46e5; }
      .btn-back { background:#f3f4f6; color:#374151; }
      .btn-back:hover { background:#e5e7eb; }

      /* Arrow */
      .arrow { position:fixed; width:0; height:0;
                border-left:6px solid transparent; border-right:6px solid transparent;
                border-bottom:7px solid #fff; z-index:2147483647;
                filter:drop-shadow(0 -1px 1px rgba(0,0,0,0.06)); }
    `;
    shadow.appendChild(s);
  }

  // ── Highlight — outline on element (scrolls with page) ────────────────────
  function highlight(el: Element) {
    clearHighlight();
    (el as HTMLElement).style.setProperty('outline', '2px dashed #6366f1', 'important');
    (el as HTMLElement).style.setProperty('outline-offset', '3px', 'important');
    (el as HTMLElement).style.setProperty('cursor', 'crosshair', 'important');
    lastHover = el;
  }
  function clearHighlight() {
    if (!lastHover) return;
    (lastHover as HTMLElement).style.removeProperty('outline');
    (lastHover as HTMLElement).style.removeProperty('outline-offset');
    (lastHover as HTMLElement).style.removeProperty('cursor');
    lastHover = null;
  }
  function flashGreen(el: Element) {
    (el as HTMLElement).style.setProperty('outline', '2px solid #22c55e', 'important');
    (el as HTMLElement).style.setProperty('outline-offset', '3px', 'important');
    setTimeout(() => {
      (el as HTMLElement).style.removeProperty('outline');
      (el as HTMLElement).style.removeProperty('outline-offset');
    }, 500);
  }
  function clearTargetOutline() {
    if (!currentTarget) return;
    (currentTarget as HTMLElement).style.removeProperty('outline');
    (currentTarget as HTMLElement).style.removeProperty('outline-offset');
    currentTarget = null;
  }

  // ── Toolbar ────────────────────────────────────────────────────────────────
  function showToolbar() {
    ensureShadow();
    if (toolbar) return;
    toolbar = document.createElement('div');
    toolbar.className = 'toolbar';
    updateToolbar();
    shadow!.appendChild(toolbar);
  }
  function updateToolbar() {
    if (!toolbar) return;
    toolbar.innerHTML = `
      <div class="t-dot"></div>
      <span class="t-text">Recording</span>
      <span class="t-count">${capturedCount} captured</span>
      <button class="t-stop" data-a="stop">Stop</button>`;
    toolbar.querySelector('[data-a="stop"]')?.addEventListener('click', () => {
      sendToPanel({ type: 'STOP_RECORDING_FROM_PAGE' });
      stopRecording();
    });
  }
  function removeToolbar() {
    if (toolbar && shadow?.contains(toolbar)) shadow.removeChild(toolbar);
    toolbar = null;
  }

  // ── Recording ──────────────────────────────────────────────────────────────
  function onOver(e: MouseEvent) {
    const t = e.target as Element;
    if (host?.contains(t)) return;
    highlight(t);
    lastHover = t;
  }
  function onOut(e: MouseEvent) {
    if (e.target === lastHover) clearHighlight();
  }
  function onClick(e: MouseEvent) {
    if (!recording) return;
    const t = e.target as Element;
    if (host?.contains(t)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    clearHighlight();
    flashGreen(t);
    const sel = buildSelector(t);
    if (!sel.primary) sel.primary = t.tagName.toLowerCase();
    capturedCount++;
    updateToolbar();
    console.log('[content] click fired, recording=', recording, 'target=', t.tagName);
    console.log('[content] sending ELEMENT_CAPTURED for', sel.primary);
    sendToPanel({
      type: 'ELEMENT_CAPTURED',
      payload: { selector: sel, tagName: t.tagName,
        innerText: ((t as HTMLElement).innerText ?? t.textContent ?? '').trim().slice(0, 80),
        timestamp: Date.now() },
    });
  }
  function startRecording() {
    recording = true; capturedCount = 0;
    ensureShadow(); showToolbar();
    document.addEventListener('mouseover', onOver,  true);
    document.addEventListener('mouseout',  onOut,   true);
    document.addEventListener('click',     onClick, true);
  }
  function stopRecording() {
    recording = false; clearHighlight(); removeToolbar();
    document.removeEventListener('mouseover', onOver,  true);
    document.removeEventListener('mouseout',  onOut,   true);
    document.removeEventListener('click',     onClick, true);
  }

  // ── Player ─────────────────────────────────────────────────────────────────
  function removeBalloon() {
    if (balloon && shadow?.contains(balloon)) shadow.removeChild(balloon);
    if (arrowEl && shadow?.contains(arrowEl)) shadow.removeChild(arrowEl);
    balloon = null; arrowEl = null;
  }

  async function showStep(step: Step) {
    ensureShadow(); removeBalloon(); clearTargetOutline();

    // Find target element
    let target: Element | null = null;
    try { target = await waitForElement(step.selector, 5000); } catch { /* centered */ }

    const total = wt?.steps.length ?? 1;
    const pct   = Math.round(((stepIdx + 1) / total) * 100);

    // Build balloon
    const b = document.createElement('div');
    b.className = 'balloon';
    b.innerHTML = `
      <div class="prog"><div class="prog-fill" style="width:${pct}%"></div></div>
      <div class="head">
        <span class="step-badge">Step ${stepIdx + 1} of ${total}</span>
        <button class="close-btn" data-a="close">✕</button>
      </div>
      <div class="body">
        <div class="step-title">${esc(step.title)}</div>
        ${step.description
          ? `<div class="step-desc">${esc(step.description)}</div>`
          : `<div class="step-desc-empty">No description added</div>`}
        <div class="foot">
          ${stepIdx > 0 ? '<button class="btn btn-back" data-a="prev">← Back</button>' : ''}
          ${stepIdx < total - 1
            ? '<button class="btn btn-next" data-a="next">Next →</button>'
            : '<button class="btn btn-next" data-a="finish">Done ✓</button>'}
        </div>
      </div>`;

    // Position balloon
    let bTop = window.innerHeight / 2 - 120;
    let bLeft = window.innerWidth / 2 - 140;

    if (target) {
      // Highlight target
      (target as HTMLElement).style.setProperty('outline', '2px solid #6366f1', 'important');
      (target as HTMLElement).style.setProperty('outline-offset', '3px', 'important');
      currentTarget = target;

      // Scroll into view then wait for layout
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await new Promise(r => setTimeout(r, 350));

      const r = target.getBoundingClientRect();
      const bW = 280, bH = 160;
      bLeft = Math.max(8, Math.min(r.left + r.width / 2 - bW / 2, window.innerWidth - bW - 8));

      if (window.innerHeight - r.bottom >= bH + 16) {
        // Below
        bTop = r.bottom + 10;
        arrowEl = document.createElement('div');
        arrowEl.className = 'arrow';
        arrowEl.style.cssText = `top:${r.bottom + 2}px;left:${r.left + r.width / 2 - 6}px;`;
        shadow!.appendChild(arrowEl);
      } else if (r.top >= bH + 16) {
        // Above
        bTop = r.top - bH - 10;
      } else {
        bTop = Math.max(8, window.innerHeight / 2 - bH / 2);
      }
    }

    b.style.top  = `${bTop}px`;
    b.style.left = `${bLeft}px`;

    b.addEventListener('click', ev => {
      const a = (ev.target as HTMLElement).closest('[data-a]');
      if (!a) return;
      const action = (a as HTMLElement).dataset['a'];
      if (action === 'next')                          advance(1);
      else if (action === 'prev')                     advance(-1);
      else if (action === 'finish' || action === 'close') stopPlayer();
    });

    if (step.advanceTrigger === 'click-target' && target)
      target.addEventListener('click', () => advance(1), { once: true });
    if (step.advanceTrigger === 'input-change' && target)
      target.addEventListener('input', () => advance(1), { once: true });

    shadow!.appendChild(b);
    balloon = b;
  }

  function advance(delta: number) {
    if (!wt) return;
    const next = stepIdx + delta;
    if (next < 0 || next >= wt.steps.length) return;
    stepIdx = next;
    void chrome.storage.local.set({ [`progress:${wt.id}`]: stepIdx });
    void showStep(wt.steps[stepIdx]!);
  }

  async function startPlayer(walkthrough: Walkthrough) {
    if (recording) stopRecording();
    document.removeEventListener('mouseover', onOver, true);
    document.removeEventListener('mouseout',  onOut,  true);
    wt = walkthrough; stepIdx = 0;

    // Restore saved progress (Part B-4: resume from correct step after refresh)
    try {
      const saved = await chrome.storage.local.get(`progress:${walkthrough.id}`);
      const savedIdx = saved[`progress:${walkthrough.id}`] as number | undefined;
      if (savedIdx != null && savedIdx > 0 && savedIdx < walkthrough.steps.length) {
        stepIdx = savedIdx;
      }
    } catch { /* ignore */ }

    if (wt.steps[stepIdx]) void showStep(wt.steps[stepIdx]!);
  }

  function stopPlayer() {
    removeBalloon(); clearTargetOutline();
    host?.remove(); host = null; shadow = null; wt = null;
    sendToPanel({ type: 'PLAYER_STOPPED' });
  }

  // ── Messages ───────────────────────────────────────────────────────────────
  function handleMsg(msg: Record<string, unknown>) {
    switch (msg['type']) {
      case 'START_RECORDING': startRecording(); break;
      case 'STOP_RECORDING':  stopRecording();  break;
      case 'START_PLAYER':    void startPlayer((msg['payload'] as { walkthrough: Walkthrough }).walkthrough); break;
      case 'STOP_PLAYER':     stopPlayer(); break;
    }
  }

  try { getPort().onMessage.addListener(handleMsg); } catch { /* ignore */ }

  // Fallback for when port isn't ready
  let lastTs = 0;
  chrome.runtime.onMessage.addListener((msg: Record<string, unknown>) => {
    const ts = (msg['timestamp'] as number) ?? 0;
    if (ts && ts === lastTs) return;
    lastTs = ts;
    handleMsg(msg);
  });
})();

function esc(s: string) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
