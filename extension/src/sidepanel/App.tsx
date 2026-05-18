import { useEffect } from 'react';
import { getToken, clearToken } from '../api';
import { useStore } from './store';
import { ErrorBoundary } from './ErrorBoundary';
import { AuthForm } from './AuthForm';
import { WalkthroughList } from './WalkthroughList';
import { RecordingPanel } from './RecordingPanel';
import { ErrorBanner } from './ErrorBanner';

export function App() {
  const { authState, setAuthState, view, setError } = useStore();

  useEffect(() => {
    getToken()
      .then(t => setAuthState(t ? 'authed' : 'unauthed'))
      .catch(() => setAuthState('unauthed'));
  }, [setAuthState]);

  function logout() {
    clearToken().then(() => { setAuthState('unauthed'); setError(null); }).catch(() => {});
  }

  if (authState === 'loading') {
    return (
      <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh' }}>
        <div style={{ textAlign:'center' }}>
          <div style={{ width:32, height:32, border:'3px solid #e4e4e7', borderTopColor:'#6366f1',
                        borderRadius:'50%', animation:'spin 0.8s linear infinite', margin:'0 auto 12px' }} />
          <p style={{ fontSize:13, color:'#71717a' }}>Loading…</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (authState === 'unauthed') {
    return <ErrorBoundary><AuthForm /></ErrorBoundary>;
  }

  return (
    <ErrorBoundary>
      <div style={{ display:'flex', flexDirection:'column', height:'100vh', background:'#fafafa' }}>
        {/* Header */}
        <div style={{
          background:'#fff', borderBottom:'1px solid #f0f0f0',
          padding:'12px 16px', display:'flex', justifyContent:'space-between', alignItems:'center',
          flexShrink: 0,
        }}>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <div style={{ width:28, height:28, background:'linear-gradient(135deg,#6366f1,#8b5cf6)',
                          borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center',
                          fontSize:14 }}>🧭</div>
            <span style={{ fontWeight:700, fontSize:15, color:'#18181b' }}>Mini Apty</span>
          </div>
          <button onClick={logout} style={{
            background:'none', border:'1px solid #e4e4e7', color:'#71717a',
            borderRadius:6, padding:'4px 10px', fontSize:12, cursor:'pointer', fontWeight:500,
          }}>
            Sign out
          </button>
        </div>

        {/* Content */}
        <div style={{ flex:1, overflow:'auto' }}>
          <ErrorBanner />
          {view === 'list'   && <WalkthroughList />}
          {view === 'record' && <RecordingPanel />}
        </div>
      </div>
    </ErrorBoundary>
  );
}
