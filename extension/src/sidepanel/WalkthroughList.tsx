import { useEffect, useState, useCallback } from 'react';
import { listWalkthroughs, deleteWalkthrough, ApiException } from '../api';
import { useStore } from './store';
import { sendToContent, getBgPort } from './bgPort';
import type { Walkthrough } from '../types';

export function WalkthroughList() {
  const { walkthroughs, setWalkthroughs, setView, setError, setAuthState, isRecording, stopRecording, clearCapture } = useStore();
  const [loading, setLoading] = useState(false);
  const [origin,  setOrigin]  = useState('');
  const [activePreview, setActivePreview] = useState<string | null>(null);

  // Listen for player stopped (user clicked Done/Close in balloon)
  useEffect(() => {
    const port = getBgPort();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handler = (msg: any) => {
      if (msg?.type === 'PLAYER_STOPPED') setActivePreview(null);
    };
    port.onMessage.addListener(handler);
    return () => port.onMessage.removeListener(handler);
  }, []);

  const load = useCallback(async (org: string) => {
    setLoading(true);
    try {
      const list = await listWalkthroughs(org);
      setWalkthroughs(list);
      void chrome.storage.local.set({ [`wt:${org}`]: list });
    } catch (err) {
      if (err instanceof ApiException) {
        if (err.error.type === 'auth') { setAuthState('unauthed'); return; }
        if (err.error.type === 'network') {
          const c = await chrome.storage.local.get(`wt:${org}`);
          const cached = c[`wt:${org}`] as Walkthrough[] | undefined;
          if (cached) { setWalkthroughs(cached); setError('Offline — showing cached data'); }
          else setError('Network unreachable and no cache available');
          return;
        }
        setError(err.message);
      }
    } finally { setLoading(false); }
  }, [setWalkthroughs, setError, setAuthState]);

  useEffect(() => {
    chrome.tabs.query({ active: true, lastFocusedWindow: true }, tabs => {
      const url = tabs[0]?.url;
      if (!url) return;
      try { const org = new URL(url).origin; setOrigin(org); void load(org); }
      catch { void load(''); }
    });
  }, [load]);

  async function handleDelete(id: string) {
    if (!confirm('Delete this walkthrough?')) return;
    try {
      await deleteWalkthrough(id);
      setWalkthroughs(walkthroughs.filter(w => w.id !== id));
    } catch (err) {
      setError(err instanceof ApiException ? err.message : 'Delete failed');
    }
  }

  function handlePreview(wt: Walkthrough) {
    chrome.tabs.query({ active: true, lastFocusedWindow: true }, tabs => {
      const tabId = tabs[0]?.id;
      if (tabId != null) {
        sendToContent(tabId, 'START_PLAYER', { payload: { walkthrough: wt } });
        setActivePreview(wt.id);
      }
    });
  }

  function handleStopPreview() {
    chrome.tabs.query({ active: true, lastFocusedWindow: true }, tabs => {
      const tabId = tabs[0]?.id;
      if (tabId != null) {
        sendToContent(tabId, 'STOP_PLAYER');
      }
    });
    setActivePreview(null);
  }

  return (
    <div style={{ padding:16 }}>
      {/* Header */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
        <div>
          <h2 style={{ fontSize:16, fontWeight:700, color:'#18181b', margin:0 }}>Walkthroughs</h2>
          {origin && <p style={{ fontSize:11, color:'#a1a1aa', marginTop:2 }}>{origin}</p>}
        </div>
        <button onClick={() => {
          // Always reset recording state before starting a new one
          if (isRecording) stopRecording();
          clearCapture();
          setView('record');
        }} style={btnPrimary}>
          + New
        </button>
      </div>

      {/* Active preview banner */}
      {activePreview && (
        <div style={{ background:'#eff6ff', border:'1px solid #bfdbfe', borderRadius:10,
                      padding:'10px 14px', marginBottom:12, display:'flex',
                      justifyContent:'space-between', alignItems:'center' }}>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <div style={{ width:8, height:8, background:'#3b82f6', borderRadius:'50%',
                          animation:'pulse 1.2s infinite' }} />
            <span style={{ fontSize:13, fontWeight:600, color:'#1d4ed8' }}>Preview active</span>
          </div>
          <button onClick={handleStopPreview} style={{
            background:'none', border:'1px solid #bfdbfe', color:'#3b82f6',
            borderRadius:6, padding:'3px 10px', fontSize:12, cursor:'pointer', fontWeight:600,
          }}>Stop</button>
        </div>
      )}

      {loading && (
        <div style={{ textAlign:'center', padding:32 }}>
          <div style={{ width:24, height:24, border:'2px solid #e4e4e7', borderTopColor:'#6366f1',
                        borderRadius:'50%', animation:'spin 0.8s linear infinite', margin:'0 auto 8px' }} />
          <p style={{ fontSize:13, color:'#a1a1aa' }}>Loading…</p>
        </div>
      )}

      {!loading && walkthroughs.length === 0 && (
        <div style={{ textAlign:'center', padding:'40px 16px' }}>
          <div style={{ fontSize:40, marginBottom:12 }}>📋</div>
          <p style={{ fontSize:14, fontWeight:600, color:'#3f3f46', marginBottom:6 }}>No walkthroughs yet</p>
          <p style={{ fontSize:13, color:'#a1a1aa', marginBottom:16 }}>
            Record a walkthrough to guide users through this page.
          </p>
          <button onClick={() => {
            if (isRecording) stopRecording();
            clearCapture();
            setView('record');
          }} style={btnPrimary}>
            + Record your first walkthrough
          </button>
        </div>
      )}

      <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
        {walkthroughs.map(wt => (
          <div key={wt.id} style={{
            background:'#fff', border:`1px solid ${activePreview === wt.id ? '#bfdbfe' : '#f0f0f0'}`,
            borderRadius:12, padding:'12px 14px',
            boxShadow: activePreview === wt.id ? '0 0 0 3px rgba(99,102,241,0.1)' : 'none',
            transition:'all 0.15s',
          }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:8 }}>
              <div style={{ flex:1, minWidth:0 }}>
                <p style={{ fontWeight:700, fontSize:14, color:'#18181b', margin:0,
                             overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                  {wt.title}
                </p>
                <p style={{ fontSize:11, color:'#a1a1aa', marginTop:3 }}>
                  {wt.steps.length} step{wt.steps.length !== 1 ? 's' : ''} · {wt.pathPattern}
                </p>
              </div>
              <div style={{ display:'flex', gap:6, flexShrink:0 }}>
                {activePreview === wt.id ? (
                  <button onClick={handleStopPreview} style={btnDanger}>■ Stop</button>
                ) : (
                  <button onClick={() => handlePreview(wt)} style={btnOutline}>▶ Play</button>
                )}
                <button onClick={() => void handleDelete(wt.id)} style={btnGhost}>🗑</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%,100%{opacity:1}50%{opacity:0.4} }
      `}</style>
    </div>
  );
}

const btnPrimary: React.CSSProperties = {
  padding:'7px 14px', background:'#6366f1', color:'#fff', border:'none',
  borderRadius:8, fontSize:13, fontWeight:700, cursor:'pointer',
};
const btnOutline: React.CSSProperties = {
  padding:'5px 12px', background:'#fff', border:'1px solid #e4e4e7',
  borderRadius:7, fontSize:12, cursor:'pointer', color:'#3f3f46', fontWeight:600,
};
const btnDanger: React.CSSProperties = {
  padding:'5px 12px', background:'#fef2f2', border:'1px solid #fecaca',
  borderRadius:7, fontSize:12, cursor:'pointer', color:'#dc2626', fontWeight:600,
};
const btnGhost: React.CSSProperties = {
  padding:'5px 8px', background:'none', border:'1px solid #f0f0f0',
  borderRadius:7, fontSize:13, cursor:'pointer', color:'#a1a1aa',
};
