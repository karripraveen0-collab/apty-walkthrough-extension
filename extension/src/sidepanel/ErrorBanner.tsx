import { useStore } from './store';

export function ErrorBanner() {
  const { error, setError } = useStore();
  if (!error) return null;
  return (
    <div style={{ background:'#fff5f5', border:'1px solid #feb2b2', borderRadius:6,
                  padding:'8px 12px', margin:'8px 0', fontSize:13, color:'#c53030',
                  display:'flex', justifyContent:'space-between', gap:8 }}>
      <span>{error}</span>
      <button onClick={() => setError(null)}
        style={{ background:'none', border:'none', cursor:'pointer', color:'#c53030', fontSize:16 }}
        aria-label="Dismiss">✕</button>
    </div>
  );
}
