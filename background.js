// background.js — Aprimo Settings Navigator service worker
// Single source of truth for nav items + sidebar toggle state.

const NAV_ITEMS = [
  { id: 'home',       label: 'Home',               icon: '🏠', path: '/dam',                                                               domain: 'dam',          mode: 'all' },
  { id: 'browse',     label: 'Browse',              icon: '🖼️', path: '/Assets/Records/Browse',                                             domain: 'dam',          mode: 'all',          dividerAfter: true },
  { id: 'opshome',    label: 'Operations Home',     icon: '🔧', path: '/MarketingOps/#/my-aprimo',                                          domain: 'marketingops', mode: 'productivity', dividerAfter: true },
  { id: 'admin',      label: 'Administration',      icon: '🛠️', path: '/MarketingOps/#/management/home',                                    domain: 'marketingops', mode: 'all' },
  { id: 'quickstart', label: 'Quick-Start Guide',   icon: '⚡', path: '/System/Guides/home',                                               domain: 'dam',          mode: 'dam' },
  { id: 'classify',   label: 'Classifications',     icon: '🗂️', path: '/System/Classifications',                                           domain: 'dam',          mode: 'dam' },
  { id: 'fields',     label: 'Field Definitions',   icon: '📝', path: '/System/FieldDefinitions',                                          domain: 'dam',          mode: 'dam' },
  { id: 'facets',     label: 'Facet Config',        icon: '🔍', path: '/System/Guides/Engine/EnterpriseSearchGuides/RegisteredFacets',     domain: 'dam',          mode: 'dam' },
  { id: 'uieditor',   label: 'UI Editor',           icon: '⚙️', path: '/dam/management/contenttypes',                                      domain: 'dam',          mode: 'dam',          dividerAfter: true },
  { id: 'spaces',     label: 'Manage Spaces',       icon: '🗃️', path: '/dam/management/spaces',                                           domain: 'dam',          mode: 'dam' },
  { id: 'branding',   label: 'Branding',            icon: '🎨', path: '/dam/management/brandportals',                                      domain: 'dam',          mode: 'dam',          dividerAfter: true },
  { id: 'contentplans', label: 'Content Plans',     icon: '📑', path: '/MarketingOps/#/mo?PageID=766&NavItem=Nav_12',                       domain: 'marketingops', mode: 'productivity' },
  { id: 'programs',   label: 'Programs',            icon: '🎯', path: '/MarketingOps/#/mo?PageID=1211&NavItem=Nav_3',                       domain: 'marketingops', mode: 'productivity' },
  { id: 'activities', label: 'Activities',          icon: '📌', path: '/MarketingOps/#/mo?PageID=1188&NavItem=Nav_1',                       domain: 'marketingops', mode: 'productivity' },
  { id: 'extattribs', label: 'Extended Attributes', icon: '🏷️', path: '/MarketingOps/#/management/ExtendedAttributes',                     domain: 'marketingops', mode: 'productivity' },
  { id: 'workreqs',   label: 'Work Requests',       icon: '📬', path: '/MarketingOps/#/management/WorkRequestForms',                      domain: 'marketingops', mode: 'productivity' },
  { id: 'datacoll',   label: 'Data Collection',     icon: '📊', path: '/MarketingOps/#/mo?PageID=12141&NavItem=DataCollectionTemplates',   domain: 'marketingops', mode: 'productivity' },
  { id: 'checklists', label: 'Checklists',          icon: '✅', path: '/MarketingOps/#/mo?PageID=12141&NavItem=StepChecklists',            domain: 'marketingops', mode: 'productivity' },
  { id: 'workflows',  label: 'Workflow Templates',  icon: '🔄', path: '/MarketingOps/#/mo?PageID=12141&NavItem=WorkflowTemplates',          domain: 'marketingops', mode: 'productivity', dividerAfter: true },
  { id: 'rules',      label: 'Rules',               icon: '📋', path: '/dam/management/rules',                                             domain: 'dam',          mode: 'dam' },
  { id: 'bizrules',   label: 'Business Rules',      icon: '⚖️', path: '/MarketingOps/#/management/BusinessRules',                          domain: 'marketingops', mode: 'productivity' },
  { id: 'users',      label: 'Users',               icon: '👤', path: '/MarketingOps/#/management/Users',                                  domain: 'marketingops', mode: 'all' },
  { id: 'groups',     label: 'User Groups',         icon: '👥', path: '/MarketingOps/#/management/Groups',                                 domain: 'marketingops', mode: 'all' },
  { id: 'sysparams',  label: 'System Parameters',   icon: '🔩', path: '/MarketingOps/#/management/SystemParameters',                       domain: 'marketingops', mode: 'productivity' },
];

// ── Config Helpers (optional feature) ─────────────────────────────
// Productivity config helpers (open-in-new-tab buttons, tree finder, DCT layout).
// Off/on is stored in chrome.storage.local under CONFIG_HELPERS_KEY. The scripts are
// NOT in the manifest: they are registered only while the option is on, so nothing
// is injected into pages when it is off. Changes apply on the next page load.
const CONFIG_HELPERS_KEY = 'config_helpers_enabled';
const CONFIG_HELPERS_MATCHES = ['https://*.aprimo.com/*'];
const CONFIG_HELPERS_SCRIPTS = [
  { id: 'config-helpers-main',   js: ['config-helpers/content.js'], runAt: 'document_idle',  world: 'MAIN' },
  { id: 'config-helpers-bridge', js: ['config-helpers/bridge.js'],  runAt: 'document_start' },
].map(s => ({ ...s, matches: CONFIG_HELPERS_MATCHES, allFrames: true, persistAcrossSessions: true }));

async function syncConfigHelpers() {
  const stored = await chrome.storage.local.get(CONFIG_HELPERS_KEY);
  const enabled = stored[CONFIG_HELPERS_KEY] === true; // default: off
  const ids = CONFIG_HELPERS_SCRIPTS.map(s => s.id);
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids });
  try {
    if (enabled && existing.length !== ids.length) {
      if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: existing.map(s => s.id) });
      await chrome.scripting.registerContentScripts(CONFIG_HELPERS_SCRIPTS);
    } else if (!enabled && existing.length) {
      await chrome.scripting.unregisterContentScripts({ ids: existing.map(s => s.id) });
    }
  } catch (err) {
    console.error('Settings Navigator: could not sync config helpers', err);
  }
}

chrome.runtime.onInstalled.addListener(syncConfigHelpers);
chrome.runtime.onStartup.addListener(syncConfigHelpers);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[CONFIG_HELPERS_KEY]) syncConfigHelpers();
});

// Opens a tab requested by config-helpers/bridge.js. Only https URLs on aprimo.com are allowed.
function openConfigHelperTab(url, sender) {
  let u;
  try { u = new URL(url); } catch (_) { return; }
  if (u.protocol !== 'https:' || !/(^|\.)aprimo\.com$/i.test(u.hostname)) return;
  const props = { url: u.href, active: true };
  if (sender.tab) {
    props.openerTabId = sender.tab.id;
    props.index = sender.tab.index + 1; // right next to the current tab
  }
  chrome.tabs.create(props);
}

// ── Keyboard shortcut ─────────────────────────────────────────────
chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-sidebar') {
    toggleSidebarInActiveTab();
  }
});

// ── Message hub ───────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

  if (message.type === 'open-tab' && typeof message.url === 'string') {
    // Ignore if the feature has been switched off since the page loaded.
    chrome.storage.local.get(CONFIG_HELPERS_KEY).then((s) => {
      if (s[CONFIG_HELPERS_KEY] === true) openConfigHelperTab(message.url, sender);
    });
    return false;
  }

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

  if (message.type === 'OPEN_TAB_WITH_SIDEBAR') {
    const opener = sender.tab;
    chrome.tabs.create({
      url: message.url,
      active: true,
      index: opener?.index !== undefined ? opener.index + 1 : undefined,
      openerTabId: opener?.id,
    }, (newTab) => {
      if (newTab?.id) {
        chrome.storage.session.set({ [`sidebar_open_${newTab.id}`]: true });
      }
    });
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
