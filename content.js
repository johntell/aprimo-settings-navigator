// content.js — Aprimo Settings Navigator sidebar injected into trial pages

// Guard: only activate on trial*.dam.aprimo.com OR trial*.aprimo.com hostnames
if (!/^trial\d+\.(?:dam\.)?aprimo\.com$/.test(location.hostname)) {
  // Not a trial environment — do nothing
  throw new Error('Aprimo Settings Navigator: not a trial environment, skipping.');
}

// domain: 'dam'          → https://trial{n}.dam.aprimo.com{path}
// domain: 'marketingops' → https://trial{n}.aprimo.com{path}
const NAV_ITEMS = [
  { id: 'home',       label: 'Home',              icon: '🏠', path: '/dam',                                                               domain: 'dam' },
  { id: 'browse',     label: 'Browse',             icon: '🖼️', path: '/Assets/Records/Browse',                                             domain: 'dam' },
  { id: 'opshome',    label: 'Operations Home',    icon: '🔧', path: '/MarketingOps/#/my-aprimo',                                      domain: 'marketingops', dividerAfter: true },
  { id: 'quickstart', label: 'Quick-Start Guide',  icon: '⚡', path: '/System/Guides/home',                                               domain: 'dam' },
  { id: 'classify',   label: 'Classifications',    icon: '🗂️', path: '/System/Classifications',                                           domain: 'dam' },
  { id: 'fields',     label: 'Field Definitions',  icon: '📝', path: '/System/FieldDefinitions',                                          domain: 'dam' },
  { id: 'facets',     label: 'Facet Config',       icon: '🔍', path: '/System/Guides/Engine/EnterpriseSearchGuides/RegisteredFacets',     domain: 'dam' },
  { id: 'uieditor',   label: 'UI Editor',          icon: '⚙️', path: '/dam/management/contenttypes',                                      domain: 'dam',          dividerAfter: true },
  { id: 'spaces',     label: 'Manage Spaces',      icon: '🗃️', path: '/dam/management/spaces',                                           domain: 'dam' },
  { id: 'branding',   label: 'Branding',           icon: '🎨', path: '/dam/management/brandportals',                                      domain: 'dam',          dividerAfter: true },
  { id: 'rules',      label: 'Rules',              icon: '📋', path: '/dam/management/rules',                                             domain: 'dam' },
  { id: 'users',      label: 'Users',              icon: '👤', path: '/MarketingOps/#/management/Users',                                  domain: 'marketingops' },
  { id: 'groups',     label: 'User Groups',        icon: '👥', path: '/MarketingOps/#/management/Groups',                                 domain: 'marketingops' },
  { id: 'sysparams',  label: 'System Parameters',  icon: '🔩', path: '/MarketingOps/#/management/SystemParameters',                       domain: 'marketingops' },
];

function buildItemUrl(trialNum, item) {
  if (item.domain === 'marketingops') {
    return `https://trial${trialNum}.aprimo.com${item.path}`;
  }
  return `https://trial${trialNum}.dam.aprimo.com${item.path}`;
}

// ── Trial number ──────────────────────────────────────────────────
function getTrialNum() {
  const m = location.hostname.match(/^trial(\d+)\.(?:dam\.)?aprimo\.com$/);
  return m ? m[1] : '?';
}

// ── Active item detection ─────────────────────────────────────────
// Paths that must match exactly (they're prefixes of other nav items)
const EXACT_MATCH_PATHS = new Set(['/dam', '/dam/']);

function isItemActive(itemPath) {
  const p = location.pathname + location.hash;
  if (EXACT_MATCH_PATHS.has(itemPath)) {
    return p === itemPath || p === itemPath.replace(/\/$/, '') || p === itemPath + '/';
  }
  return p.startsWith(itemPath);
}

// ── Sidebar element ───────────────────────────────────────────────
let sidebar = null;

function buildSidebar() {
  if (sidebar) return;

  const trialNum = getTrialNum();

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

  // Trial badge
  const trialEl = document.createElement('div');
  trialEl.id = 'aprimo-nav-trial';
  trialEl.textContent = `trial${trialNum}`;
  sidebar.appendChild(trialEl);

  // Nav items
  const nav = document.createElement('nav');
  nav.id = 'aprimo-nav-items';

  for (const item of NAV_ITEMS) {
    const a = document.createElement('a');
    a.className = 'aprimo-nav-item';
    a.href = buildItemUrl(trialNum, item);
    a.setAttribute('data-path', item.path);
    a.setAttribute('title', item.label);
    a.innerHTML = `
      <span class="aprimo-nav-icon">${item.icon}</span>
      <span class="aprimo-nav-label">${item.label}</span>
    `;
    if (isItemActive(item.path)) a.classList.add('aprimo-nav-item--active');
    nav.appendChild(a);
    if (item.dividerAfter) {
      const hr = document.createElement('hr');
      hr.className = 'aprimo-nav-divider';
      nav.appendChild(hr);
    }
  }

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

  // Notes: load saved value then auto-save on input
  const notesArea  = document.getElementById('aprimo-nav-notes-area');
  const notesSaved = document.getElementById('aprimo-nav-notes-saved');
  const notesKey   = `notes_trial${trialNum}`;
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

  // ── Client homepage section ──────────────────────────────────────
  const clientSection = document.createElement('div');
  clientSection.id = 'aprimo-nav-client';
  clientSection.innerHTML = `
    <label class="aprimo-nav-notes-label">Client Homepage</label>
    <input id="aprimo-nav-client-url" type="url" placeholder="https://client.com" spellcheck="false" autocomplete="off" />
    <div id="aprimo-nav-client-btns" hidden>
      <a id="aprimo-client-images" class="aprimo-client-btn" target="_blank" rel="noopener">🖼 Images</a>
      <a id="aprimo-client-pdfs"   class="aprimo-client-btn" target="_blank" rel="noopener">📄 PDFs</a>
      <a id="aprimo-client-yt"     class="aprimo-client-btn" target="_blank" rel="noopener">▶ YouTube</a>
    </div>
  `;
  sidebar.appendChild(clientSection);

  const clientInput = document.getElementById('aprimo-nav-client-url');
  const clientBtns  = document.getElementById('aprimo-nav-client-btns');
  const clientKey   = `client_url_trial${trialNum}`;
  let clientSaveTimer;

  function updateClientBtns(val) {
    const trimmed = val.trim();
    if (!trimmed) { clientBtns.hidden = true; return; }
    clientBtns.hidden = false;
    // Extract hostname for search queries, fall back to raw value
    let query = trimmed;
    try { query = new URL(trimmed).hostname.replace(/^www\./, ''); } catch (_) {}
    document.getElementById('aprimo-client-images').href =
      `https://www.google.com/search?q=${encodeURIComponent(query)}&tbm=isch&tbs=isz:l`;
    document.getElementById('aprimo-client-pdfs').href =
      `https://www.google.com/search?q=site:${encodeURIComponent(query)}+filetype:pdf`;
    document.getElementById('aprimo-client-yt').href =
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  }

  chrome.storage.local.get(clientKey, (result) => {
    const saved = result[clientKey] ?? '';
    clientInput.value = saved;
    updateClientBtns(saved);
  });

  clientInput.addEventListener('input', () => {
    updateClientBtns(clientInput.value);
    clearTimeout(clientSaveTimer);
    clientSaveTimer = setTimeout(() => {
      chrome.storage.local.set({ [clientKey]: clientInput.value });
    }, 600);
  });
}

// ── Layout push ───────────────────────────────────────────────────
// Inject a persistent <style> in <head> using a CSS custom property.
// The header bar (damui1) is excluded — it doesn't respond reliably.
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

// ── Initial state on page load ────────────────────────────────────
chrome.runtime.sendMessage({ type: 'GET_SIDEBAR_STATE' }, (response) => {
  if (chrome.runtime.lastError) return; // extension context gone
  if (response?.open) setSidebarVisible(true);
});

// ── SPA navigation — update active item as URL changes ────────────
let lastPath = location.pathname;
let lastHash = location.hash;

// Watch for URL changes via title mutations (common SPA pattern)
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
  // Fallback: observe head for title being added
  titleObserver.observe(document.head, { childList: true, subtree: true });
}

// Also catch history API navigation and hash-only changes (MarketingOps SPA)
window.addEventListener('popstate', updateActiveItems);
window.addEventListener('hashchange', updateActiveItems);

// Aprimo uses pushState for SPA routing — intercept it
(function patchHistory() {
  const orig = history.pushState.bind(history);
  history.pushState = function (...args) {
    orig(...args);
    setTimeout(updateActiveItems, 50); // small delay for URL to settle
  };
  const origReplace = history.replaceState.bind(history);
  history.replaceState = function (...args) {
    origReplace(...args);
    setTimeout(updateActiveItems, 50);
  };
})();

// ── Keyboard shortcut fallback ────────────────────────────────────
// Chrome's command registration via manifest can be unreliable (conflicts,
// not set by user, service worker dormant). This keydown listener in the
// content script is a guaranteed fallback — Alt+Shift+A toggles directly.
window.addEventListener('keydown', (e) => {
  if (e.altKey && e.shiftKey && e.code === 'KeyA' && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    e.stopPropagation();
    // Toggle via background so storage stays in sync
    chrome.runtime.sendMessage({ type: 'TOGGLE_SIDEBAR' });
  }
}, true); // capture phase so it fires before the page sees it
