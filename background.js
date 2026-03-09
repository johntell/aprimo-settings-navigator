// background.js — Aprimo Settings Navigator service worker
// Single source of truth for nav items + sidebar toggle state.

// domain: 'dam'          → https://trial{n}.dam.aprimo.com{path}
// domain: 'marketingops' → https://trial{n}.aprimo.com{path}
const NAV_ITEMS = [
  { id: 'home',       label: 'Home',              icon: '🏠', path: '/dam',                                                               domain: 'dam' },
  { id: 'browse',     label: 'Browse',             icon: '🖼️', path: '/Assets/Records/Browse',                                             domain: 'dam' },
  { id: 'opshome',    label: 'Operations Home',    icon: '🔧', path: '/MarketingOps/#/my-aprimo',                                      domain: 'marketingops' },
  { id: 'quickstart', label: 'Quick-Start Guide',  icon: '⚡', path: '/System/Guides/home',                                               domain: 'dam' },
  { id: 'classify',   label: 'Classifications',    icon: '🗂️', path: '/System/Classifications',                                           domain: 'dam' },
  { id: 'fields',     label: 'Field Definitions',  icon: '📝', path: '/System/FieldDefinitions',                                          domain: 'dam' },
  { id: 'facets',     label: 'Facet Config',       icon: '🔍', path: '/System/Guides/Engine/EnterpriseSearchGuides/RegisteredFacets',     domain: 'dam' },
  { id: 'uieditor',   label: 'UI Editor',          icon: '⚙️', path: '/dam/management/contenttypes',                                      domain: 'dam' },
  { id: 'spaces',     label: 'Manage Spaces',      icon: '🗃️', path: '/dam/management/spaces',                                           domain: 'dam' },
  { id: 'branding',   label: 'Branding',           icon: '🎨', path: '/dam/management/brandportals',                                      domain: 'dam' },
  { id: 'extattribs', label: 'Extended Attributes',icon: '🏷️', path: '/MarketingOps/#/management/ExtendedAttributes',                      domain: 'marketingops' },
  { id: 'workflows',  label: 'Workflow Templates', icon: '🔄', path: '/MarketingOps/#/mo?PageID=12141&NavItem=WorkflowTemplates',           domain: 'marketingops' },
  { id: 'datacoll',   label: 'Data Collection',    icon: '📊', path: '/MarketingOps/#/mo?PageID=12141&NavItem=DataCollectionTemplates',    domain: 'marketingops' },
  { id: 'checklists', label: 'Checklists',         icon: '✅', path: '/MarketingOps/#/mo?PageID=12141&NavItem=StepChecklists',             domain: 'marketingops' },
  { id: 'rules',      label: 'Rules',              icon: '📋', path: '/dam/management/rules',                                             domain: 'dam' },
  { id: 'users',      label: 'Users',              icon: '👤', path: '/MarketingOps/#/management/Users',                                  domain: 'marketingops' },
  { id: 'groups',     label: 'User Groups',        icon: '👥', path: '/MarketingOps/#/management/Groups',                                 domain: 'marketingops' },
  { id: 'sysparams',  label: 'System Parameters',  icon: '🔩', path: '/MarketingOps/#/management/SystemParameters',                       domain: 'marketingops' },
];

// ── Keyboard shortcut ─────────────────────────────────────────────
chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-sidebar') {
    toggleSidebarInActiveTab();
  }
});

// ── Message hub ───────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

  if (message.type === 'GET_NAV_ITEMS') {
    sendResponse({ navItems: NAV_ITEMS });
    return false;
  }

  if (message.type === 'TOGGLE_SIDEBAR') {
    toggleSidebarInActiveTab().then(() => sendResponse({ ok: true }));
    return true; // keep channel open for async response
  }

  if (message.type === 'GET_SIDEBAR_STATE') {
    // sender.tab.id is the tab that sent the message (content script)
    const key = `sidebar_open_${sender.tab.id}`;
    chrome.storage.session.get(key, (result) => {
      sendResponse({ open: result[key] ?? false });
    });
    return true;
  }

  if (message.type === 'SIDEBAR_CLOSED_BY_USER') {
    const key = `sidebar_open_${sender.tab.id}`;
    chrome.storage.session.set({ [key]: false });
    return false;
  }

  return false;
});

// ── Toggle helper ─────────────────────────────────────────────────
async function toggleSidebarInActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  const key = `sidebar_open_${tab.id}`;
  const stored = await chrome.storage.session.get(key);
  const isOpen = stored[key] ?? false;
  const next = !isOpen;

  await chrome.storage.session.set({ [key]: next });

  // Relay to content script — may fail if page is still loading, that's fine
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'SET_SIDEBAR', open: next });
  } catch (_) {
    // Content script not ready yet — it will request its state on load
  }
}

// ── Clean up storage when a tab closes ───────────────────────────
chrome.tabs.onRemoved.addListener((tabId) => {
  const key = `sidebar_open_${tabId}`;
  chrome.storage.session.remove(key);
});
