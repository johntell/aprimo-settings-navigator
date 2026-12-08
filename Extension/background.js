// Opens tabs requested by bridge.js. Only https URLs on aprimo.com are allowed.
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== 'open-tab' || typeof msg.url !== 'string') return;
  let u;
  try { u = new URL(msg.url); } catch (e) { return; }
  if (u.protocol !== 'https:' || !/(^|\.)aprimo\.com$/i.test(u.hostname)) return;
  const props = { url: u.href, active: true };
  if (sender.tab) {
    props.openerTabId = sender.tab.id;
    props.index = sender.tab.index + 1; // right next to the current tab
  }
  chrome.tabs.create(props);
});
