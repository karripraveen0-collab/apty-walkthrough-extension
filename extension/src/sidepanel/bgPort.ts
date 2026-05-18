/**
 * Shared persistent port to background service worker.
 * Used by both RecordingPanel and WalkthroughList.
 */
let _port: chrome.runtime.Port | null = null;

export function getBgPort(): chrome.runtime.Port {
  if (!_port) {
    _port = chrome.runtime.connect({ name: 'panel' });
    _port.onDisconnect.addListener(() => { _port = null; });
  }
  return _port;
}

export function sendToContent(tabId: number, type: string, extra?: Record<string, unknown>) {
  try {
    getBgPort().postMessage({ type, tabId, ...extra });
  } catch {
    // Port disconnected — reconnect and retry once
    _port = null;
    try { getBgPort().postMessage({ type, tabId, ...extra }); } catch { /* ignore */ }
  }
}
