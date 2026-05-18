/**
 * Robust element targeting strategy.
 * Priority: stable data-attrs → id → aria-label → name/placeholder → text → structural
 */
import type { StepSelector } from './types';

const STABLE_ATTRS = [
  'data-testid', 'data-cy', 'data-qa', 'data-id',
  'id', 'name', 'aria-label', 'placeholder', 'href', 'type', 'role',
] as const;

export function buildSelector(el: Element): StepSelector {
  const tag = el.tagName.toLowerCase();

  // 1. Try each stable attribute — pick first that uniquely identifies the element
  for (const attr of STABLE_ATTRS) {
    const val = el.getAttribute(attr);
    if (!val?.trim()) continue;
    try {
      const sel = `${tag}[${attr}="${CSS.escape(val.trim())}"]`;
      if (document.querySelectorAll(sel).length === 1) {
        return {
          primary: sel,
          label: val.trim(),
          textFallback: buildTextFallback(el),
          structuralFallback: buildStructural(el),
        };
      }
    } catch { /* invalid CSS, skip */ }
  }

  // 2. Build structural path as primary (always works, even if fragile)
  const structural = buildStructural(el);
  const text = buildTextFallback(el);

  return {
    primary: structural || `${tag}`,  // never empty
    textFallback: text,
    structuralFallback: structural,
    label: (el as HTMLElement).innerText?.trim().slice(0, 40) || tag,
  };
}

function buildTextFallback(el: Element): string | undefined {
  const text = el.textContent?.trim().slice(0, 40);
  if (!text) return undefined;
  return `${el.tagName.toLowerCase()}:text("${text}")`;
}

function buildStructural(el: Element): string {
  const parts: string[] = [];
  let cur: Element | null = el;

  while (cur && cur !== document.documentElement) {
    const parent = cur.parentElement;
    if (!parent) break;

    const tag = cur.tagName.toLowerCase();
    const siblings = Array.from(parent.children).filter(c => c.tagName === cur!.tagName);

    if (siblings.length > 1) {
      const idx = siblings.indexOf(cur) + 1;
      parts.unshift(`${tag}:nth-of-type(${idx})`);
    } else {
      parts.unshift(tag);
    }

    cur = parent;
    // Stop at body to keep selector reasonably short
    if (cur.tagName.toLowerCase() === 'body') break;
  }

  return parts.length > 0 ? parts.join(' > ') : el.tagName.toLowerCase();
}

export function resolveSelector(sel: StepSelector): Element | null {
  // 1. Primary
  if (sel.primary) {
    try {
      const el = document.querySelector(sel.primary);
      if (el) return el;
    } catch { /* invalid selector */ }
  }

  // 2. Text fallback — parse our custom :text() pseudo
  if (sel.textFallback) {
    const m = sel.textFallback.match(/^(\w+):text\("(.+)"\)$/);
    if (m) {
      const [, tag, text] = m;
      const found = Array.from(document.querySelectorAll(tag ?? '*'))
        .find(e => e.textContent?.trim().startsWith(text ?? ''));
      if (found) return found;
    }
  }

  // 3. Structural fallback
  if (sel.structuralFallback && sel.structuralFallback !== sel.primary) {
    try {
      const el = document.querySelector(sel.structuralFallback);
      if (el) return el;
    } catch { /* invalid */ }
  }

  return null;
}

export function waitForElement(sel: StepSelector, ms = 10_000): Promise<Element> {
  return new Promise((resolve, reject) => {
    const existing = resolveSelector(sel);
    if (existing) { resolve(existing); return; }

    const timer = setTimeout(() => {
      obs.disconnect();
      reject(new Error(`Element not found: ${sel.primary}`));
    }, ms);

    const obs = new MutationObserver(() => {
      const el = resolveSelector(sel);
      if (el) { clearTimeout(timer); obs.disconnect(); resolve(el); }
    });

    obs.observe(document.body, { childList: true, subtree: true, attributes: true });
  });
}
