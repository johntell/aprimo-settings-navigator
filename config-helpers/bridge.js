// Runs in the extension's isolated world. content.js (page world) posts a message here,
// and this forwards it to the background worker, which opens the tab.
window.addEventListener('message', (e) => {
  if (e.source !== window) return;
  const d = e.data;
  if (!d || d.source !== 'aprimo-config-links' || d.type !== 'open-tab' || typeof d.url !== 'string') return;
  chrome.runtime.sendMessage({ type: 'open-tab', url: d.url });
});
