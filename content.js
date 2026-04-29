// content.js — Aprimo Settings Navigator sidebar

// Guard: only activate on pages with DAM or MarketingOps paths.
// This prevents the script from running on unrelated pages that happen to
// match the broad host patterns in manifest.json (e.g. aprimo.com login page).
const _relevantPaths = ['/dam', '/MarketingOps', '/Assets', '/System'];
if (!_relevantPaths.some(p => location.pathname.startsWith(p))) {
  throw new Error('Aprimo Settings Navigator: not a relevant page, skipping.');
}

// ── Nav item definitions ──────────────────────────────────────────
// mode: 'all'          → shown in both DAM and Productivity modes
// mode: 'dam'          → shown in DAM mode only
// mode: 'productivity' → shown in Productivity mode only
// domain: 'dam'          → routes to the *.dam.aprimo.com origin
// domain: 'marketingops' → routes to the *.aprimo.com origin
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

// ── Environment detection ─────────────────────────────────────────
// Derives the DAM and Operations base origins from the current hostname.
// Works for trial environments, production (mo.dam.aprimo.com), and
// custom brand portals (*.demobrandportal.com).
function getBaseUrls() {
  const { hostname, protocol } = location;

  const trialDam = hostname.match(/^(trial\d+)\.dam\.aprimo\.com$/);
  if (trialDam) return { dam: `${protocol}//${hostname}`, ops: `${protocol}//${trialDam[1]}.aprimo.com` };

  const trialOps = hostname.match(/^(trial\d+)\.aprimo\.com$/);
  if (trialOps) return { dam: `${protocol}//${trialOps[1]}.dam.aprimo.com`, ops: `${protocol}//${hostname}` };

  const dam = hostname.match(/^(.+)\.dam\.aprimo\.com$/);
  if (dam) return { dam: `${protocol}//${hostname}`, ops: `${protocol}//${dam[1]}.aprimo.com` };

  const ops = hostname.match(/^(.+)\.aprimo\.com$/);
  if (ops) return { dam: `${protocol}//${ops[1]}.dam.aprimo.com`, ops: `${protocol}//${hostname}` };

  // Custom domain (brand portals, etc.) — use current origin for both
  return { dam: location.origin, ops: location.origin };
}

function getEnvLabel() {
  const m = location.hostname.match(/^(trial\d+)\.(?:dam\.)?aprimo\.com$/);
  return m ? `trial${m[1]}` : location.hostname;
}

// Returns a stable key shared by both the DAM and MarketingOps domains of the
// same environment, so notes persist regardless of which side the user is on.
// e.g. trial121.dam.aprimo.com AND trial121.aprimo.com → "trial121"
//      mo.dam.aprimo.com        AND mo.aprimo.com       → "mo"
function getEnvKey() {
  const h = location.hostname;
  const m = h.match(/^(.+?)\.(?:dam\.)?aprimo\.com$/);
  if (m) return m[1];
  return h; // custom domains (brand portals etc.)
}

function buildItemUrl(item) {
  const { dam, ops } = getBaseUrls();
  return (item.domain === 'marketingops' ? ops : dam) + item.path;
}

// ── Active item detection ─────────────────────────────────────────
const EXACT_MATCH_PATHS = new Set(['/dam', '/dam/']);

function isItemActive(itemPath) {
  // Include search params so custom links with ?query=… can match
  const p = location.pathname + location.search + location.hash;
  if (EXACT_MATCH_PATHS.has(itemPath)) {
    return p === itemPath || p === itemPath.replace(/\/$/, '') || p === itemPath + '/';
  }
  return p.startsWith(itemPath);
}

// ── Sidebar element ───────────────────────────────────────────────
let sidebar = null;
let currentMode = 'dam';
let cachedCustomConfig = null;

/** Merge built-in NAV_ITEMS with user-created custom items. */
function getAllItemsById() {
  const map = {};
  NAV_ITEMS.forEach(item => { map[item.id] = item; });
  const custom = cachedCustomConfig?.customItems ?? [];
  custom.forEach(ci => { map[ci.id] = { ...ci, mode: 'all', custom: true }; });
  return map;
}

/**
 * Returns the ordered, mode-filtered list of items to show.
 * When a custom config exists, uses its explicit order/hidden/divider data.
 * Otherwise falls back to the default NAV_ITEMS behaviour.
 */
function getVisibleItems(mode) {
  const cfg = cachedCustomConfig;

  if (mode === 'custom') {
    // Custom mode: apply user's order/hidden config; falls back to all items if not configured
    let items;
    if (cfg?.order?.length) {
      const byId = getAllItemsById();
      items = cfg.order.map(id => byId[id]).filter(Boolean);
      const hiddenSet = new Set(cfg.hidden ?? []);
      items = items.filter(item => !hiddenSet.has(item.id));
    } else {
      items = [
        ...NAV_ITEMS,
        ...(cfg?.customItems ?? []).map(ci => ({ ...ci, mode: 'all', custom: true })),
      ];
    }
    return items; // No mode filter — user chose what to include
  }

  // DAM / Productivity / All: always use original NAV_ITEMS order, ignore custom config
  let items = NAV_ITEMS.slice();
  if (mode !== 'both') {
    items = items.filter(item => item.mode === 'all' || item.mode === mode);
  }
  return items;
}

function renderNavItems(mode) {
  const nav = document.getElementById('aprimo-nav-items');
  if (!nav) return;
  nav.innerHTML = '';
  const cfg = cachedCustomConfig;
  const hasCustomOrder = cfg?.order?.length > 0;
  const visible = getVisibleItems(mode);

  visible.forEach((item, idx) => {
    const url = buildItemUrl(item);

    const a = document.createElement('a');
    a.className = 'aprimo-nav-item';
    a.href = url;
    a.setAttribute('data-path', item.path);
    a.setAttribute('title', item.label);
    a.innerHTML = `
      <span class="aprimo-nav-icon">${item.icon}</span>
      <span class="aprimo-nav-label">${item.label}</span>
      <span class="aprimo-nav-newtab-btn" role="button" tabindex="0" title="Open in new tab" aria-label="Open in new tab"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg></span>
    `;
    if (isItemActive(item.path)) a.classList.add('aprimo-nav-item--active');

    const newTabBtn = a.querySelector('.aprimo-nav-newtab-btn');
    const openInNewTab = () => {
      chrome.runtime.sendMessage({ type: 'OPEN_TAB_WITH_SIDEBAR', url });
    };
    newTabBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openInNewTab();
    });
    newTabBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        openInNewTab();
      }
    });

    nav.appendChild(a);

    // Divider logic:
    // Custom mode uses cfg.dividers; all other modes use the original dividerAfter flags.
    const useCustomDividers = mode === 'custom' && hasCustomOrder;
    const hasDivider = useCustomDividers
      ? (cfg.dividers ?? []).includes(item.id)
      : !!item.dividerAfter;

    if (hasDivider && idx < visible.length - 1) {
      // For original modes, suppress when the next item also carries dividerAfter
      // (consecutive-group logic prevents stacked dividers on mode switch)
      const shouldRender = useCustomDividers ? true : !visible[idx + 1].dividerAfter;
      if (shouldRender) {
        const hr = document.createElement('hr');
        hr.className = 'aprimo-nav-divider';
        nav.appendChild(hr);
      }
    }
  });
}

function updateModeButtons() {
  const modeEl = document.getElementById('aprimo-nav-mode');
  if (!modeEl) return;
  modeEl.querySelectorAll('.aprimo-mode-btn').forEach(btn => {
    btn.classList.toggle('aprimo-mode-btn--active', btn.getAttribute('data-mode') === currentMode);
  });
}

function buildSidebar() {
  if (sidebar) return;

  sidebar = document.createElement('div');
  sidebar.id = 'aprimo-nav-sidebar';
  sidebar.setAttribute('role', 'navigation');
  sidebar.setAttribute('aria-label', 'Aprimo Settings Navigator');

  // Header
  const header = document.createElement('div');
  header.id = 'aprimo-nav-header';
  header.innerHTML = `
    <span class="aprimo-nav-title">Navigator</span>
    <button id="aprimo-nav-close" aria-label="Close sidebar" title="Close">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
        <line x1="18" y1="6" x2="6" y2="18"/>
        <line x1="6" y1="6" x2="18" y2="18"/>
      </svg>
    </button>
  `;
  sidebar.appendChild(header);

  // Mode selector
  const modeEl = document.createElement('div');
  modeEl.id = 'aprimo-nav-mode';
  modeEl.innerHTML = `
    <button class="aprimo-mode-btn" data-mode="both"         title="All">All</button>
    <button class="aprimo-mode-btn" data-mode="dam"          title="DAM">🖼️</button>
    <button class="aprimo-mode-btn" data-mode="productivity" title="Productivity">🛠️</button>
    <button class="aprimo-mode-btn" data-mode="custom"       title="Custom / Favourites">⭐</button>
  `;
  sidebar.appendChild(modeEl);

  // Nav items (populated after mode loads from storage)
  const nav = document.createElement('nav');
  nav.id = 'aprimo-nav-items';
  sidebar.appendChild(nav);

  // Notes section
  const notesSection = document.createElement('div');
  notesSection.id = 'aprimo-nav-notes';
  notesSection.innerHTML = `
    <label class="aprimo-nav-notes-label">Notes <span class="aprimo-nav-notes-saved" id="aprimo-nav-notes-saved"></span></label>
    <textarea id="aprimo-nav-notes-area" placeholder="Field names, reminders…" spellcheck="false"></textarea>
  `;
  sidebar.appendChild(notesSection);

  document.body.appendChild(sidebar);

  // Close button
  document.getElementById('aprimo-nav-close').addEventListener('click', () => {
    setSidebarVisible(false);
    chrome.runtime.sendMessage({ type: 'SIDEBAR_CLOSED_BY_USER' });
  });

  // Mode buttons
  modeEl.querySelectorAll('.aprimo-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const newMode = btn.getAttribute('data-mode');
      if (newMode === currentMode) return;
      currentMode = newMode;
      chrome.storage.local.set({ nav_mode: currentMode });
      updateModeButtons();
      renderNavItems(currentMode);
    });
  });

  // Notes: load saved value then auto-save on input
  const notesArea  = document.getElementById('aprimo-nav-notes-area');
  const notesSaved = document.getElementById('aprimo-nav-notes-saved');
  const notesKey   = `notes_${getEnvKey()}`;
  let saveTimer;

  chrome.storage.local.get(notesKey, (result) => {
    notesArea.value = result[notesKey] ?? '';
  });

  notesArea.addEventListener('input', () => {
    clearTimeout(saveTimer);
    notesSaved.textContent = '';
    saveTimer = setTimeout(() => {
      chrome.storage.local.set({ [notesKey]: notesArea.value }, () => {
        notesSaved.textContent = 'saved';
        setTimeout(() => { notesSaved.textContent = ''; }, 1500);
      });
    }, 600);
  });

  // Load saved mode + custom config then render nav items
  chrome.storage.local.get(['nav_mode', 'nav_custom_config'], (result) => {
    cachedCustomConfig = result['nav_custom_config'] ?? null;
    currentMode = result['nav_mode'] ?? 'dam';
    updateModeButtons();
    renderNavItems(currentMode);
  });
}

// ── Layout push ───────────────────────────────────────────────────
let sidebarIsOpen = false;
let layoutStyleEl = null;

function ensureLayoutStyle() {
  if (layoutStyleEl && layoutStyleEl.isConnected) return;
  layoutStyleEl = document.createElement('style');
  layoutStyleEl.id = 'aprimo-nav-layout';
  layoutStyleEl.textContent = `
    :root { --aprimo-nav-width: 0px; }
    html, body {
      max-width: calc(100vw - var(--aprimo-nav-width)) !important;
      overflow-x: hidden !important;
      transition: max-width 0.22s cubic-bezier(0.16,1,0.3,1) !important;
    }
    body > *:not(#aprimo-nav-sidebar),
    body > * > *:not(#aprimo-nav-sidebar) {
      max-width: calc(100vw - var(--aprimo-nav-width)) !important;
      transition: max-width 0.22s cubic-bezier(0.16,1,0.3,1) !important;
    }
  `;
  document.head.insertBefore(layoutStyleEl, document.head.firstChild);
}

function applyLayoutPush(visible) {
  ensureLayoutStyle();
  document.documentElement.style.setProperty('--aprimo-nav-width', visible ? '220px' : '0px');
}

function setSidebarVisible(visible) {
  if (!sidebar) buildSidebar();
  sidebarIsOpen = visible;
  sidebar.classList.toggle('aprimo-nav-sidebar--open', visible);
  applyLayoutPush(visible);
}

function updateActiveItems() {
  if (!sidebar) return;
  sidebar.querySelectorAll('.aprimo-nav-item').forEach(a => {
    const itemPath = a.getAttribute('data-path');
    a.classList.toggle('aprimo-nav-item--active', isItemActive(itemPath));
  });
  if (sidebarIsOpen) applyLayoutPush(true);
}

// ── Messages from background.js ───────────────────────────────────
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'SET_SIDEBAR') {
    setSidebarVisible(message.open);
  }
});

// ── Live config sync — re-render sidebar when popup changes settings ──
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.nav_custom_config) {
    cachedCustomConfig = changes.nav_custom_config.newValue ?? null;
    if (sidebar) renderNavItems(currentMode);
  }
  if (changes.nav_mode) {
    const newMode = changes.nav_mode.newValue;
    if (newMode && newMode !== currentMode) {
      currentMode = newMode;
      updateModeButtons();
      if (sidebar) renderNavItems(currentMode);
    }
  }
});

// ── Initial state on page load ────────────────────────────────────
chrome.runtime.sendMessage({ type: 'GET_SIDEBAR_STATE' }, (response) => {
  if (chrome.runtime.lastError) return;
  if (response?.open) setSidebarVisible(true);
});

// ── SPA navigation — update active item as URL changes ────────────
let lastPath = location.pathname;
let lastHash = location.hash;

const titleObserver = new MutationObserver(() => {
  if (location.pathname !== lastPath || location.hash !== lastHash) {
    lastPath = location.pathname;
    lastHash = location.hash;
    updateActiveItems();
  }
});

const titleEl = document.querySelector('title');
if (titleEl) {
  titleObserver.observe(titleEl, { childList: true, subtree: true, characterData: true });
} else {
  titleObserver.observe(document.head, { childList: true, subtree: true });
}

window.addEventListener('popstate', updateActiveItems);
window.addEventListener('hashchange', updateActiveItems);

(function patchHistory() {
  const orig = history.pushState.bind(history);
  history.pushState = function (...args) {
    orig(...args);
    setTimeout(updateActiveItems, 50);
  };
  const origReplace = history.replaceState.bind(history);
  history.replaceState = function (...args) {
    origReplace(...args);
    setTimeout(updateActiveItems, 50);
  };
})();

// ── Keyboard shortcut ─────────────────────────────────────────────
function keyHandler(e) {
  if (e.altKey && e.shiftKey && e.code === 'KeyA' && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    e.stopPropagation();
    chrome.runtime.sendMessage({ type: 'TOGGLE_SIDEBAR' });
  }
}

window.addEventListener('keydown', keyHandler, true);

function addKeyListenerToFrame(frame) {
  const attach = () => {
    try {
      const win = frame.contentWindow;
      if (!win) return;
      win.removeEventListener('keydown', keyHandler, true);
      win.addEventListener('keydown', keyHandler, true);
    } catch (_) {}
  };
  attach();
  frame.addEventListener('load', attach);
}

document.querySelectorAll('iframe').forEach(addKeyListenerToFrame);

const iframeObserver = new MutationObserver((mutations) => {
  for (const m of mutations) {
    for (const node of m.addedNodes) {
      if (node.nodeType !== 1) continue;
      if (node.tagName === 'IFRAME') addKeyListenerToFrame(node);
      node.querySelectorAll && node.querySelectorAll('iframe').forEach(addKeyListenerToFrame);
    }
  }
});
iframeObserver.observe(document.documentElement, { childList: true, subtree: true });
