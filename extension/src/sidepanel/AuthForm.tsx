import { useState } from 'react';
import { login, signup, ApiException } from '../api';
import { useStore } from './store';

export function AuthForm() {
  const { setAuthState, setError } = useStore();
  const [mode, setMode]     = useState<'login'|'signup'>('login');
  const [email, setEmail]   = useState('');
  const [password, setPass] = useState('');
  const [busy, setBusy]     = useState(false);
  const [localErr, setLocalErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setLocalErr('');
    try {
      mode === 'signup' ? await signup(email, password) : await login(email, password);
      setAuthState('authed');
    } catch (err) {
      setLocalErr(err instanceof ApiException ? err.message : 'Unexpected error — is the backend running?');
    } finally { setBusy(false); }
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center',
                  justifyContent:'center', minHeight:'100vh', padding:24, background:'#fafafa' }}>
      {/* Logo */}
      <div style={{ marginBottom:24, textAlign:'center' }}>
        <div style={{ width:52, height:52, background:'linear-gradient(135deg,#6366f1,#8b5cf6)',
                      borderRadius:14, display:'flex', alignItems:'center', justifyContent:'center',
                      fontSize:24, margin:'0 auto 12px', boxShadow:'0 8px 24px rgba(99,102,241,0.3)' }}>
          🧭
        </div>
        <h1 style={{ fontSize:20, fontWeight:800, color:'#18181b', margin:0 }}>Mini Apty</h1>
        <p style={{ fontSize:13, color:'#71717a', marginTop:4 }}>
          {mode === 'login' ? 'Sign in to your account' : 'Create a new account'}
        </p>
      </div>

      {/* Card */}
      <div style={{ width:'100%', maxWidth:320, background:'#fff', borderRadius:16,
                    border:'1px solid #f0f0f0', padding:24,
                    boxShadow:'0 4px 24px rgba(0,0,0,0.06)' }}>
        {localErr && (
          <div style={{ background:'#fef2f2', border:'1px solid #fecaca', borderRadius:8,
                        padding:'10px 12px', marginBottom:16, fontSize:13, color:'#dc2626' }}>
            {localErr}
          </div>
        )}

        <form onSubmit={e => void submit(e)} style={{ display:'flex', flexDirection:'column', gap:14 }}>
          <div>
            <label style={{ fontSize:12, fontWeight:600, color:'#52525b', display:'block', marginBottom:6 }}>
              Email address
            </label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)}
              required style={inputStyle} placeholder="you@example.com" />
          </div>
          <div>
            <label style={{ fontSize:12, fontWeight:600, color:'#52525b', display:'block', marginBottom:6 }}>
              Password
            </label>
            <input type="password" value={password} onChange={e => setPass(e.target.value)}
              required minLength={8} style={inputStyle} placeholder="Min 8 characters" />
          </div>
          <button type="submit" disabled={busy} style={{
            padding:'10px', background: busy ? '#a5b4fc' : '#6366f1',
            color:'#fff', border:'none', borderRadius:10, fontSize:14,
            fontWeight:700, cursor: busy ? 'not-allowed' : 'pointer',
            marginTop:4, transition:'background 0.15s',
          }}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div style={{ marginTop:16, textAlign:'center', fontSize:13, color:'#71717a' }}>
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <button onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setLocalErr(''); }}
            style={{ background:'none', border:'none', color:'#6366f1', cursor:'pointer',
                     fontSize:13, fontWeight:700, padding:0 }}>
            {mode === 'login' ? 'Sign up' : 'Sign in'}
          </button>
        </div>
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width:'100%', padding:'9px 12px', border:'1px solid #e4e4e7',
  borderRadius:8, fontSize:14, outline:'none', color:'#18181b',
  background:'#fafafa', transition:'border-color 0.15s',
};
