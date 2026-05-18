import { useEffect, useRef, useState } from 'react';
import { createWalkthrough, ApiException } from '../api';
import { useStore } from './store';
import { getBgPort, sendToContent } from './bgPort';

// Use shared port
function getPort() { return getBgPort(); }

export function RecordingPanel() {
  const {
    isRecording, capturedSteps, draftTitle,
    startRecording, stopRecording, addCapture, updateStep, removeStep, clearCapture,
    setDraftTitle, setView, setWalkthroughs, walkthroughs, setError,
  } = useStore();

  const [saving,  setSaving]  = useState(false);
  const [localErr, setLocalErr] = useState('');
  const tabInfoRef = useRef<{ origin: string; pathname: string; tabId: number } | null>(null);
  const [tabDisplay, setTabDisplay] = useState('');

  useEffect(() => {
    chrome.tabs.query({ active: true, lastFocusedWindow: true }, tabs => {
      const tab = tabs[0];
      if (!tab?.url || tab.id == null) return;
      try {
        const u = new URL(tab.url);
        tabInfoRef.current = { origin: u.origin, pathname: u.pathname, tabId: tab.id };
        setTabDisplay(`${u.hostname}${u.pathname}`);
      } catch { /* ignore */ }
    });
  }, []);

  // Listen for ELEMENT_CAPTURED — via port only (background relays from content)
  useEffect(() => {
    const port = getPort();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handler = (msg: any) => {
      if (msg?.type === 'ELEMENT_CAPTURED' && msg?.payload) addCapture(msg.payload);
      if (msg?.type === 'STOP_RECORDING_FROM_PAGE') stopRecording();
    };
    port.onMessage.addListener(handler);
    return () => { port.onMessage.removeListener(handler); };
  }, [addCapture, stopRecording]);

  function sendToContentScript(type: string, extra?: Record<string, unknown>) {
    const tabId = tabInfoRef.current?.tabId;
    if (tabId == null) return;
    sendToContent(tabId, type, extra);
  }

  function toggleRecord() {
    if (isRecording) {
      stopRecording();
      sendToContentScript('STOP_RECORDING');
    } else {
      startRecording();
      sendToContentScript('START_RECORDING');
    }
  }

  function cancel() {
    if (isRecording) { stopRecording(); sendToContentScript('STOP_RECORDING'); }
    clearCapture();
    setView('list');
  }

  async function save() {
    const tabInfo = tabInfoRef.current;
    if (!tabInfo) { setLocalErr('Cannot detect current tab'); return; }
    if (capturedSteps.length === 0) { setLocalErr('Capture at least one step first'); return; }
    setSaving(true); setLocalErr('');
    try {
      const saved = await createWalkthrough({
        title: draftTitle, origin: tabInfo.origin,
        pathPattern: tabInfo.pathname, steps: capturedSteps,
      });
      // Write to backend (source of truth) AND extension storage (offline cache)
      const updatedList = [...walkthroughs, saved];
      setWalkthroughs(updatedList);
      void chrome.storage.local.set({ [`wt:${tabInfo.origin}`]: updatedList });
      clearCapture();
      setView('list');
    } catch (err) {
      setLocalErr(err instanceof ApiException ? err.message : 'Save failed');
    } finally { setSaving(false); }
  }

  return (
    <div style={{ padding:16 }}>
      {/* Header */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
        <div>
          <h2 style={{ fontSize:16, fontWeight:700, color:'#18181b', margin:0 }}>New Walkthrough</h2>
          {tabDisplay && <p style={{ fontSize:11, color:'#a1a1aa', marginTop:2 }}>{tabDisplay}</p>}
        </div>
        <button onClick={cancel} style={{
          background:'none', border:'1px solid #e4e4e7', color:'#71717a',
          borderRadius:6, padding:'4px 10px', fontSize:12, cursor:'pointer',
        }}>Cancel</button>
      </div>

      {localErr && (
        <div style={{ background:'#fef2f2', border:'1px solid #fecaca', borderRadius:8,
                      padding:'10px 12px', marginBottom:12, fontSize:13, color:'#dc2626' }}>
          {localErr}
        </div>
      )}

      {/* Title input */}
      <div style={{ marginBottom:14 }}>
        <label style={labelStyle}>Walkthrough title</label>
        <input value={draftTitle} onChange={e => setDraftTitle(e.target.value)}
          style={inputStyle} placeholder="e.g. How to create a project" />
      </div>

      {/* Record button */}
      <button onClick={toggleRecord} style={{
        width:'100%', padding:'11px', border:'none', borderRadius:10,
        fontSize:14, fontWeight:700, cursor:'pointer',
        background: isRecording
          ? 'linear-gradient(135deg,#ef4444,#dc2626)'
          : 'linear-gradient(135deg,#6366f1,#8b5cf6)',
        color:'#fff',
        boxShadow: isRecording
          ? '0 4px 14px rgba(239,68,68,0.35)'
          : '0 4px 14px rgba(99,102,241,0.35)',
        display:'flex', alignItems:'center', justifyContent:'center', gap:8,
        transition:'all 0.2s',
      }}>
        {isRecording ? (
          <>
            <span style={{ width:10, height:10, background:'#fff', borderRadius:2, display:'inline-block' }} />
            Stop Recording ({capturedSteps.length} captured)
          </>
        ) : (
          <>
            <span style={{ width:10, height:10, background:'#fff', borderRadius:'50%', display:'inline-block' }} />
            Start Recording
          </>
        )}
      </button>

      {isRecording && (
        <div style={{ background:'#f0fdf4', border:'1px solid #bbf7d0', borderRadius:10,
                      padding:'10px 14px', marginTop:10, fontSize:12, color:'#166534',
                      display:'flex', alignItems:'flex-start', gap:8 }}>
          <span style={{ fontSize:16 }}>💡</span>
          <div>
            <strong>Hover</strong> any element → blue outline appears.<br />
            <strong>Click</strong> it → green flash → captured.
          </div>
        </div>
      )}

      {/* Captured steps */}
      {capturedSteps.length > 0 && (
        <div style={{ marginTop:20 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
            <p style={{ fontSize:13, fontWeight:700, color:'#3f3f46', margin:0 }}>
              Steps ({capturedSteps.length})
            </p>
          </div>

          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {capturedSteps.map((step, i) => (
              <div key={step.id} style={{
                background:'#fff', border:'1px solid #f0f0f0', borderRadius:12,
                padding:'12px 14px', boxShadow:'0 1px 4px rgba(0,0,0,0.04)',
              }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
                  <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                    <div style={{ width:22, height:22, background:'#6366f1', borderRadius:6,
                                  display:'flex', alignItems:'center', justifyContent:'center',
                                  fontSize:11, fontWeight:700, color:'#fff', flexShrink:0 }}>
                      {i + 1}
                    </div>
                    <span style={{ fontSize:11, color:'#a1a1aa', fontFamily:'monospace',
                                   overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap',
                                   maxWidth:160 }}>
                      {step.selector.label ?? step.selector.primary}
                    </span>
                  </div>
                  <button onClick={() => removeStep(step.id)} style={{
                    background:'none', border:'none', color:'#f87171', cursor:'pointer', fontSize:16, padding:0,
                  }}>×</button>
                </div>

                <input value={step.title}
                  onChange={e => updateStep(step.id, { title: e.target.value })}
                  style={{ ...inputStyle, marginBottom:6, fontSize:13 }} placeholder="Step title *" />

                <textarea value={step.description}
                  onChange={e => updateStep(step.id, { description: e.target.value })}
                  style={{ ...inputStyle, resize:'vertical', minHeight:52, fontSize:12 }}
                  placeholder="Description (optional)" />

                <select value={step.advanceTrigger}
                  onChange={e => updateStep(step.id, {
                    advanceTrigger: e.target.value as 'next-button' | 'click-target' | 'input-change',
                  })}
                  style={{ ...inputStyle, marginTop:6, fontSize:12, color:'#52525b' }}>
                  <option value="next-button">Advance: Next button click</option>
                  <option value="click-target">Advance: Click on element</option>
                  <option value="input-change">Advance: Input change</option>
                </select>
              </div>
            ))}
          </div>

          <button onClick={() => void save()} disabled={saving} style={{
            width:'100%', padding:'11px', background: saving ? '#a5b4fc' : '#18181b',
            color:'#fff', border:'none', borderRadius:10, fontSize:14,
            fontWeight:700, cursor: saving ? 'not-allowed' : 'pointer', marginTop:14,
            boxShadow:'0 4px 14px rgba(0,0,0,0.15)',
          }}>
            {saving ? 'Saving…' : '💾 Save Walkthrough'}
          </button>
        </div>
      )}
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  fontSize:12, fontWeight:600, color:'#52525b', display:'block', marginBottom:6,
};
const inputStyle: React.CSSProperties = {
  width:'100%', padding:'9px 12px', border:'1px solid #e4e4e7',
  borderRadius:8, fontSize:14, outline:'none', color:'#18181b',
  background:'#fafafa',
};
