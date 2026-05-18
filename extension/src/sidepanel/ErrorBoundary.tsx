import { Component, type ReactNode } from 'react';

interface State { crashed: boolean; msg: string; }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { crashed: false, msg: '' };
  static getDerivedStateFromError(e: unknown): State {
    return { crashed: true, msg: e instanceof Error ? e.message : 'Unknown error' };
  }
  override render() {
    if (this.state.crashed) return (
      <div style={{ padding:16, background:'#fff5f5', color:'#c53030', borderRadius:8, margin:8 }}>
        <strong>Something went wrong</strong>
        <p style={{ marginTop:6, fontSize:13 }}>{this.state.msg}</p>
        <button onClick={() => this.setState({ crashed:false, msg:'' })}
          style={{ marginTop:8, padding:'4px 12px', cursor:'pointer' }}>Retry</button>
      </div>
    );
    return this.props.children;
  }
}
