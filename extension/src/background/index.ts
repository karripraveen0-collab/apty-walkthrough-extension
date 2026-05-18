// MV3 Service Worker

chrome.alarms.create('keepAlive', { periodInMinutes: 0.33 });
chrome.alarms.onAlarm.addListener(() => {});

chrome.action.onClicked.addListener((tab) => {
  if (tab.id != null) chrome.sidePanel.open({ tabId: tab.id }).catch(() => {});
});

const panelPorts = new Set<chrome.runtime.Port>();
const contentPorts = new Map<number, chrome.runtime.Port>();
// Track which tabs have been injected already
const injectedTabs = new Set<number>();

chrome.runtime.onConnect.addListener((port) => {
  console.log('[BG] connect:', port.name, port.sender?.tab?.id);

  if (port.name === 'panel') {
    panelPorts.add(port);
    port.onDisconnect.addListener(() => panelPorts.delete(port));

    port.onMessage.addListener(async (msg: Record<string, unknown>) => {
      const tabId = msg['tabId'] as number | undefined;
      if (tabId == null) return;
      console.log('[BG] panel→content:', msg['type'], 'tab:', tabId);

      // Only inject if not already injected for this tab
      if (!injectedTabs.has(tabId)) {
        try {
          await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
          injectedTabs.add(tabId);
          console.log('[BG] injected tab', tabId);
          // Wait for port to connect
          await new Promise(r => setTimeout(r, 200));
        } catch (e) {
          console.log('[BG] inject error:', e);
        }
      }

      // Send via port if available
      const contentPort = contentPorts.get(tabId);
      if (contentPort) {
        try { contentPort.postMessage(msg); console.log('[BG] sent via port'); return; } catch { /* fall through */ }
      }

      // Fallback: direct sendMessage (reaches all content script instances)
      chrome.tabs.sendMessage(tabId, msg)
        .then(() => console.log('[BG] sent via sendMessage'))
        .catch(e => console.log('[BG] sendMessage failed:', e.message));
    });

  } else if (port.name === 'content') {
    const tabId = port.sender?.tab?.id;
    console.log('[BG] content port registered tab:', tabId);
    if (tabId != null) {
      contentPorts.set(tabId, port);
      port.onDisconnect.addListener(() => {
        if (contentPorts.get(tabId) === port) {
          contentPorts.delete(tabId);
          // Allow re-injection if tab navigates
          injectedTabs.delete(tabId);
        }
      });
      port.onMessage.addListener((msg: Record<string, unknown>) => {
        console.log('[BG] content→panel:', msg['type']);
        panelPorts.forEach(p => { try { p.postMessage(msg); } catch { /* ignore */ } });
      });
    }
  }
});

// Clear injection tracking when tab navigates
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading') {
    injectedTabs.delete(tabId);
    contentPorts.delete(tabId);
  }
});
