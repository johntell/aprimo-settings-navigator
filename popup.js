// popup.js — Aprimo Settings Navigator

(async () => {
  // ── 1. Get active tab ────────────────────────────────────────────
  const [chromeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = chromeTab?.url ?? '';

  // ── 2. Parse URL ─────────────────────────────────────────────────
  let hostname = '';
  let currentPath = '/';
  try {
    const u = new URL(url);
    hostname = u.hostname;
    currentPath = u.pathname + (u.search || '') + u.hash;
  } catch (_) {}

  const isSupportedHost = /\.aprimo\.com$/.test(hostname) || /\.demobrandportal\.com$/.test(hostname);
  const isSupportedPath = ['/dam', '/MarketingOps', '/Assets', '/System'].some(p => currentPath.startsWith(p));

  if (!isSupportedHost || !isSupportedPath) {
    document.getElementById('not-aprimo-msg').hidden = false;
    return;
  }

  // ── 3. Base URL helpers ──────────────────────────────────────────
  function getBaseUrls(h) {
    const trialDam = h.match(/^(trial\d+)\.dam\.aprimo\.com$/);
    if (trialDam) return { dam: `https://${h}`, ops: `https://${trialDam[1]}.aprimo.com` };
    const trialOps = h.match(/^(trial\d+)\.aprimo\.com$/);
    if (trialOps) return { dam: `https://${trialOps[1]}.dam.aprimo.com`, ops: `https://${h}` };
    const dam = h.match(/^(.+)\.dam\.aprimo\.com$/);
    if (dam) return { dam: `https://${h}`, ops: `https://${dam[1]}.aprimo.com` };
    const ops = h.match(/^(.+)\.aprimo\.com$/);
    if (ops) return { dam: `https://${ops[1]}.dam.aprimo.com`, ops: `https://${h}` };
    return { dam: `https://${h}`, ops: `https://${h}` };
  }

  function getEnvLabel(h) {
    const m = h.match(/^(.+?)\.(?:dam\.)?aprimo\.com$/);
    return m ? m[1] : h;
  }

  const { dam: damBase, ops: opsBase } = getBaseUrls(hostname);

  // ── 4. Environment badge ─────────────────────────────────────────
  document.getElementById('trial-badge').textContent = getEnvLabel(hostname);

  // ── 5. Load nav items + custom config ────────────────────────────
  const { navItems: NAV_ITEMS } = await chrome.runtime.sendMessage({ type: 'GET_NAV_ITEMS' });
  const stored = await chrome.storage.local.get(['nav_mode', 'nav_custom_config']);

  let sidebarMode = stored.nav_mode ?? 'dam';
  let cfg = stored.nav_custom_config ?? {};
  cfg.order      = cfg.order      ?? null;
  cfg.hidden     = cfg.hidden     ?? [];
  cfg.dividers   = cfg.dividers   ?? [];
  cfg.customItems = cfg.customItems ?? [];

  // ── 6. Item helpers ──────────────────────────────────────────────
  function buildItemUrl(item) {
    return (item.domain === 'marketingops' ? opsBase : damBase) + item.path;
  }

  /** Merge built-in NAV_ITEMS with user's custom items into one lookup. */
  function getAllItemsById() {
    const map = {};
    NAV_ITEMS.forEach(item => { map[item.id] = item; });
    cfg.customItems.forEach(ci => { map[ci.id] = { ...ci, mode: 'all', custom: true }; });
    return map;
  }

  /** All items in user-defined order (or default order if no custom order set). */
  function getOrderedItems() {
    const byId = getAllItemsById();
    if (cfg.order && cfg.order.length) {
      return cfg.order.map(id => byId[id]).filter(Boolean);
    }
    // Default: built-in order + any custom items appended
    return [
      ...NAV_ITEMS,
      ...cfg.customItems.map(ci => ({ ...ci, mode: 'all', custom: true })),
    ];
  }

  function isVisible(item) {
    return !cfg.hidden.includes(item.id);
  }

  /** Items visible in the nav list for a given sidebar mode. */
  function getNavItems(mode) {
    if (mode === 'custom') {
      // Custom mode: use user's order/hidden config, no mode filter
      return getOrderedItems().filter(isVisible);
    }
    // DAM / Productivity / All: always use original NAV_ITEMS order, ignore custom config
    if (mode === 'both') return NAV_ITEMS.slice();
    return NAV_ITEMS.filter(item => item.mode === 'all' || item.mode === mode);
  }

  // ── 7. Nav list rendering (DAM / Productivity / All tabs) ────────
  const navList = document.getElementById('nav-list');
  const tabOrigin = new URL(url).origin;
  const exactPaths = new Set(['/dam', '/dam/']);

  function renderNavList(mode) {
    navList.innerHTML = '';
    const items = getNavItems(mode);
    items.forEach((item, idx) => {
      const dest = buildItemUrl(item);
      const itemOrigin = new URL(item.domain === 'marketingops' ? opsBase : damBase).origin;
      const domainMatches = tabOrigin === itemOrigin;
      const isCurrent = domainMatches && (
        exactPaths.has(item.path)
          ? (currentPath === item.path || currentPath === item.path.replace(/\/$/, '') || currentPath === item.path + '/')
          : currentPath.startsWith(item.path)
      );

      const wrap = document.createElement('div');
      wrap.className = 'nav-item-wrap';
      if (isCurrent) wrap.classList.add('is-current');

      const btn = document.createElement('button');
      btn.className = 'nav-btn';
      btn.innerHTML = `
        <span class="nav-icon">${item.icon}</span>
        <span class="nav-label">${item.label}</span>
      `;
      btn.addEventListener('click', () => {
        chrome.tabs.update(chromeTab.id, { url: dest });
        window.close();
      });
      wrap.appendChild(btn);

      const newTabBtn = document.createElement('button');
      newTabBtn.className = 'nav-newtab-btn';
      newTabBtn.title = 'Open in new tab';
      newTabBtn.setAttribute('aria-label', 'Open in new tab');
      newTabBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>';
      newTabBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        chrome.tabs.create({
          url: dest,
          active: true,
          index: chromeTab.index + 1,
          openerTabId: chromeTab.id,
        });
        window.close();
      });
      wrap.appendChild(newTabBtn);

      navList.appendChild(wrap);

      // Divider rendering:
      // Custom mode uses cfg.dividers; all other modes use the original dividerAfter flags.
      const useCustomDividers = mode === 'custom' && cfg.order?.length;
      const hasDivider = useCustomDividers
        ? cfg.dividers.includes(item.id)
        : !!item.dividerAfter;

      if (hasDivider && idx < items.length - 1) {
        const shouldRender = useCustomDividers ? true : !items[idx + 1].dividerAfter;
        if (shouldRender) {
          const hr = document.createElement('hr');
          hr.className = 'nav-divider';
          navList.appendChild(hr);
        }
      }
    });
  }

  // ── 8. Custom config panel ────────────────────────────────────────
  const customPanel     = document.getElementById('custom-panel');
  const customItemsList = document.getElementById('custom-items-list');

  function saveConfig() {
    chrome.storage.local.set({ nav_custom_config: cfg });
  }

  /** If no explicit order has been set, initialise it from the current default order. */
  function ensureOrder() {
    if (!cfg.order || !cfg.order.length) {
      cfg.order = getOrderedItems().map(i => i.id);
    }
  }

  function renderCustomList() {
    customItemsList.innerHTML = '';
    const items = getOrderedItems();

    items.forEach((item, idx) => {
      const visible    = isVisible(item);
      const hasDivider = cfg.dividers.includes(item.id);
      const isCustom   = item.custom === true;

      const row = document.createElement('div');
      row.className = 'cfg-row' +
        (visible ? '' : ' cfg-row--hidden') +
        (hasDivider ? ' cfg-row--divider-after' : '');
      row.setAttribute('draggable', 'true');
      row.setAttribute('data-idx', idx);

      row.innerHTML = `
        <span class="cfg-drag-handle" title="Drag to reorder">⠿</span>
        <button class="cfg-toggle ${visible ? 'cfg-toggle--on' : ''}"
                data-id="${item.id}"
                title="${visible ? 'Hide from sidebar' : 'Show in sidebar'}">
          ${visible
            ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`
            : `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
          }
        </button>
        <span class="cfg-icon">${item.icon}</span>
        <span class="cfg-label" title="${item.label}">${item.label}</span>
        <div class="cfg-actions">
          <button class="cfg-btn cfg-divider-btn ${hasDivider ? 'cfg-divider-btn--on' : ''}"
                  data-id="${item.id}" title="${hasDivider ? 'Remove separator' : 'Add separator below'}">─</button>
          ${isCustom ? `<button class="cfg-btn cfg-del-btn" data-id="${item.id}" title="Delete">×</button>` : ''}
        </div>
      `;
      customItemsList.appendChild(row);
    });

    // ── Drag-and-drop reordering ──────────────────────────────────
    let dragSrcIdx = null;

    customItemsList.querySelectorAll('.cfg-row[draggable]').forEach(row => {
      row.addEventListener('dragstart', e => {
        dragSrcIdx = parseInt(row.getAttribute('data-idx'), 10);
        e.dataTransfer.effectAllowed = 'move';
        // Delay class add so the drag image captures the normal state
        requestAnimationFrame(() => row.classList.add('cfg-row--dragging'));
      });

      row.addEventListener('dragover', e => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        customItemsList.querySelectorAll('.cfg-row').forEach(r => r.classList.remove('cfg-row--drag-over'));
        if (parseInt(row.getAttribute('data-idx'), 10) !== dragSrcIdx) {
          row.classList.add('cfg-row--drag-over');
        }
      });

      row.addEventListener('dragleave', () => {
        row.classList.remove('cfg-row--drag-over');
      });

      row.addEventListener('drop', e => {
        e.preventDefault();
        const targetIdx = parseInt(row.getAttribute('data-idx'), 10);
        if (dragSrcIdx === null || dragSrcIdx === targetIdx) return;
        ensureOrder();
        const [moved] = cfg.order.splice(dragSrcIdx, 1);
        cfg.order.splice(targetIdx, 0, moved);
        saveConfig();
        renderCustomList();
      });

      row.addEventListener('dragend', () => {
        customItemsList.querySelectorAll('.cfg-row').forEach(r =>
          r.classList.remove('cfg-row--dragging', 'cfg-row--drag-over')
        );
        dragSrcIdx = null;
      });
    });

    // ── Event: toggle visibility
    customItemsList.querySelectorAll('.cfg-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        ensureOrder();
        if (cfg.hidden.includes(id)) {
          cfg.hidden = cfg.hidden.filter(h => h !== id);
        } else {
          cfg.hidden.push(id);
        }
        saveConfig();
        renderCustomList();
      });
    });

    // ── Event: toggle divider
    customItemsList.querySelectorAll('.cfg-divider-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        ensureOrder();
        if (cfg.dividers.includes(id)) {
          cfg.dividers = cfg.dividers.filter(d => d !== id);
        } else {
          cfg.dividers.push(id);
        }
        saveConfig();
        renderCustomList();
      });
    });

    // ── Event: delete custom item
    customItemsList.querySelectorAll('.cfg-del-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        ensureOrder();
        cfg.order       = cfg.order.filter(i => i !== id);
        cfg.customItems = cfg.customItems.filter(i => i.id !== id);
        cfg.hidden      = cfg.hidden.filter(i => i !== id);
        cfg.dividers    = cfg.dividers.filter(i => i !== id);
        saveConfig();
        renderCustomList();
      });
    });
  }

  // ── Reset custom config ───────────────────────────────────────────
  document.getElementById('custom-reset-btn').addEventListener('click', () => {
    cfg.order       = null;
    cfg.hidden      = [];
    cfg.dividers    = [];
    cfg.customItems = [];
    saveConfig();
    renderCustomList();
  });

  // ── 9. Add custom item form ───────────────────────────────────────
  const urlInput   = document.getElementById('custom-url-input');
  const urlPreview = document.getElementById('custom-url-preview');
  const labelInput = document.getElementById('custom-label-input');
  const addBtn     = document.getElementById('custom-add-btn');

  // ── Emoji picker ──────────────────────────────────────────────────
  const emojiPickerWrap = document.getElementById('emoji-picker-wrap');
  const emojiBtn        = document.getElementById('custom-emoji-btn');
  const emojiPicker     = document.getElementById('emoji-picker');
  const emojiSearch     = document.getElementById('emoji-search');
  const emojiGrid       = document.getElementById('emoji-grid');

  let selectedEmoji = '🔖';

  const EMOJI_LIST = [
    {e:'📁',n:'folder'},{e:'📂',n:'folder open'},{e:'🗂️',n:'card index dividers filing'},
    {e:'🔖',n:'bookmark'},{e:'🔗',n:'link'},{e:'🔍',n:'magnifying glass search find'},
    {e:'🏠',n:'home house'},{e:'⚙️',n:'gear settings config'},{e:'🔧',n:'wrench tool settings'},
    {e:'🛠️',n:'hammer wrench tools'},{e:'📊',n:'bar chart analytics data'},
    {e:'📈',n:'chart trending up analytics'},{e:'📉',n:'chart trending down'},
    {e:'📋',n:'clipboard list'},{e:'📌',n:'pushpin pinned'},
    {e:'📍',n:'round pushpin location'},{e:'📅',n:'calendar date'},
    {e:'🗓️',n:'spiral calendar schedule'},{e:'⏰',n:'alarm clock time'},
    {e:'📄',n:'page document file'},{e:'📃',n:'page curl document'},
    {e:'📑',n:'bookmark tabs document'},{e:'📝',n:'memo pencil write notes'},
    {e:'✏️',n:'pencil write edit'},{e:'📒',n:'ledger notebook'},
    {e:'📓',n:'notebook'},{e:'📚',n:'books library'},
    {e:'📜',n:'scroll'},{e:'🗒️',n:'spiral notepad'},
    {e:'🗃️',n:'card file box'},{e:'🗄️',n:'file cabinet storage'},
    {e:'💾',n:'floppy disk save'},{e:'💿',n:'optical disk cd'},
    {e:'💻',n:'laptop computer'},{e:'🖥️',n:'desktop computer monitor'},
    {e:'🖱️',n:'computer mouse'},{e:'⌨️',n:'keyboard'},
    {e:'📱',n:'mobile phone'},{e:'🖨️',n:'printer'},
    {e:'📡',n:'satellite antenna'},{e:'🔌',n:'electric plug'},
    {e:'🖼️',n:'frame picture photo image'},{e:'🎨',n:'artist palette art design'},
    {e:'📸',n:'camera flash photo'},{e:'📷',n:'camera photo'},
    {e:'🎬',n:'clapper board video film'},{e:'🎵',n:'musical note audio'},
    {e:'📺',n:'television tv'},{e:'🎭',n:'performing arts theater'},
    {e:'💬',n:'speech bubble chat comment'},{e:'📢',n:'loudspeaker announcement'},
    {e:'📣',n:'megaphone announce'},{e:'🔔',n:'bell notification alert'},
    {e:'🤝',n:'handshake partnership'},{e:'👥',n:'people users group'},
    {e:'👤',n:'person user profile'},{e:'👑',n:'crown leader'},
    {e:'✅',n:'check mark approved done complete'},{e:'❌',n:'cross mark error remove'},
    {e:'⚠️',n:'warning caution alert'},{e:'ℹ️',n:'information info'},
    {e:'🚀',n:'rocket launch fast'},{e:'⚡',n:'lightning bolt fast energy'},
    {e:'🔥',n:'fire hot trending'},{e:'💡',n:'light bulb idea'},
    {e:'✨',n:'sparkles new magic'},{e:'🎯',n:'bullseye target goal'},
    {e:'🏆',n:'trophy winner award'},{e:'🥇',n:'gold medal first place'},
    {e:'⭐',n:'star favourite'},{e:'🌟',n:'glowing star featured'},
    {e:'🔑',n:'key access'},{e:'🗝️',n:'old key'},
    {e:'🔒',n:'locked secure'},{e:'🔓',n:'unlocked open'},
    {e:'🛡️',n:'shield protect security'},{e:'🌐',n:'globe world web internet'},
    {e:'🗺️',n:'world map'},{e:'🧭',n:'compass direction'},
    {e:'💼',n:'briefcase business work'},{e:'🏢',n:'office building company'},
    {e:'📦',n:'package box shipping'},{e:'🏷️',n:'label tag'},
    {e:'💰',n:'money bag'},{e:'💳',n:'credit card payment'},
    {e:'🔴',n:'red circle'},{e:'🟠',n:'orange circle'},{e:'🟡',n:'yellow circle'},
    {e:'🟢',n:'green circle'},{e:'🔵',n:'blue circle'},{e:'🟣',n:'purple circle'},
    {e:'🎁',n:'gift present'},{e:'🧩',n:'puzzle piece'},{e:'🎮',n:'video game controller'},
    {e:'🧲',n:'magnet'},{e:'🔭',n:'telescope'},{e:'🔬',n:'microscope'},
    {e:'📐',n:'triangular ruler'},{e:'📏',n:'ruler measure'},{e:'✂️',n:'scissors cut'},
    {e:'😀',n:'smile happy face'},{e:'😊',n:'smile blush happy'},
    {e:'😎',n:'cool sunglasses'},{e:'👍',n:'thumbs up like'},
    {e:'💪',n:'flexed biceps strong'},{e:'🙌',n:'raising hands celebrate'},
    {e:'👏',n:'clapping hands applause'},{e:'🎉',n:'party celebration'},
    {e:'🌍',n:'globe earth'},{e:'🌱',n:'seedling plant grow'},
    {e:'☀️',n:'sun'},{e:'🌙',n:'moon'},{e:'❄️',n:'snowflake ice cold'},
    {e:'🌊',n:'wave ocean water'},
  ];

  function renderEmojiGrid(filter) {
    const items = filter
      ? EMOJI_LIST.filter(({n}) => n.includes(filter.toLowerCase()))
      : EMOJI_LIST;
    emojiGrid.innerHTML = '';
    items.forEach(({e}) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emoji-item';
      btn.textContent = e;
      btn.addEventListener('click', () => {
        selectedEmoji = e;
        emojiBtn.textContent = e;
        emojiPicker.hidden = true;
        emojiSearch.value = '';
        renderEmojiGrid('');
      });
      emojiGrid.appendChild(btn);
    });
  }

  renderEmojiGrid('');

  emojiBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    emojiPicker.hidden = !emojiPicker.hidden;
    if (!emojiPicker.hidden) emojiSearch.focus();
  });

  emojiSearch.addEventListener('input', () => renderEmojiGrid(emojiSearch.value.trim()));

  document.addEventListener('click', (e) => {
    if (!emojiPickerWrap.contains(e.target)) {
      emojiPicker.hidden = true;
    }
  });

  let parsedPath   = null;
  let parsedDomain = null;

  function extractPath(raw) {
    try {
      const u = new URL(raw);
      // Preserve query string AND hash — both can be meaningful in Aprimo SPAs
      return u.pathname + (u.search || '') + (u.hash || '');
    } catch (_) {}
    if (raw.startsWith('/')) return raw;
    return null;
  }

  function detectDomain(path) {
    if (path.startsWith('/MarketingOps')) return 'marketingops';
    if (path.startsWith('/dam'))          return 'dam';
    if (path.startsWith('/Assets'))       return 'dam';
    if (path.startsWith('/System'))       return 'dam';
    return null;
  }

  function updateUrlPreview() {
    const raw = urlInput.value.trim();
    if (!raw) {
      urlPreview.textContent = '';
      urlPreview.className   = '';
      parsedPath = parsedDomain = null;
      updateAddBtn();
      return;
    }
    const path   = extractPath(raw);
    const domain = path ? detectDomain(path) : null;
    if (path && domain) {
      parsedPath   = path;
      parsedDomain = domain;
      urlPreview.textContent = `✓ ${path}  (${domain === 'marketingops' ? 'Productivity' : 'DAM'})`;
      urlPreview.className   = 'url-preview--ok';
    } else {
      parsedPath = parsedDomain = null;
      urlPreview.textContent = '✗ Unrecognised Aprimo URL';
      urlPreview.className   = 'url-preview--err';
    }
    updateAddBtn();
  }

  function updateAddBtn() {
    addBtn.disabled = !(parsedPath && parsedDomain && labelInput.value.trim());
  }

  urlInput.addEventListener('input',  updateUrlPreview);
  labelInput.addEventListener('input', updateAddBtn);

  addBtn.addEventListener('click', () => {
    const label = labelInput.value.trim();
    const icon  = selectedEmoji;
    if (!parsedPath || !parsedDomain || !label) return;

    const id = 'custom_' + Date.now();
    ensureOrder();
    cfg.customItems.push({ id, label, icon, path: parsedPath, domain: parsedDomain });
    cfg.order.push(id);
    saveConfig();

    // Reset form
    urlInput.value   = '';
    labelInput.value = '';
    selectedEmoji    = '🔖';
    emojiBtn.textContent = '🔖';
    urlPreview.textContent = '';
    urlPreview.className   = '';
    parsedPath = parsedDomain = null;
    addBtn.disabled = true;

    renderCustomList();
  });

  // ── 10. Tab management ───────────────────────────────────────────
  const tabBar = document.getElementById('tab-bar');
  tabBar.hidden = false;

  let activeTabName = sidebarMode; // 'dam' | 'productivity' | 'both' | 'custom'

  const rootEl = document.getElementById('root');

  function switchToTab(tabName) {
    activeTabName = tabName;

    // Update button active states
    tabBar.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('tab-btn--active', btn.getAttribute('data-tab') === tabName);
    });

    const showConfig = tabName === 'custom';
    navList.hidden     = showConfig;
    customPanel.hidden = !showConfig;
    // Fixed height only when config panel is open (needed for flex scroll layout)
    rootEl.classList.toggle('root--configure', showConfig);

    // Every tab click (including ⭐) updates the sidebar mode
    if (tabName !== sidebarMode) {
      sidebarMode = tabName;
      chrome.storage.local.set({ nav_mode: sidebarMode });
    }

    if (showConfig) {
      renderCustomList();
    } else {
      renderNavList(tabName);
    }
  }

  tabBar.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchToTab(btn.getAttribute('data-tab')));
  });

  // ── 10b. Config helpers toggle (optional feature) ────────────────
  // Stored as config_helpers_enabled; background.js registers/unregisters the scripts.
  const helpersToggle = document.getElementById('helpers-toggle');
  const helpersReload = document.getElementById('helpers-reload');
  const helpersStored = await chrome.storage.local.get('config_helpers_enabled');
  helpersToggle.checked = helpersStored.config_helpers_enabled === true;
  document.getElementById('options-row').hidden = false;

  helpersToggle.addEventListener('change', async () => {
    await chrome.storage.local.set({ config_helpers_enabled: helpersToggle.checked });
    // Scripts are (un)registered for new page loads only, so the open tab needs a reload.
    helpersReload.hidden = false;
  });
  document.getElementById('helpers-reload-btn').addEventListener('click', () => {
    chrome.tabs.reload(chromeTab.id);
    window.close();
  });

  // ── 11. Sidebar toggle state ─────────────────────────────────────
  const storageKey = `sidebar_open_${chromeTab.id}`;
  const stateStored = await chrome.storage.session.get(storageKey);
  const sidebarOpen = stateStored[storageKey] ?? false;

  const footer       = document.getElementById('footer');
  const toggleBtn    = document.getElementById('sidebar-toggle-btn');
  const sidebarLabel = document.getElementById('sidebar-label');
  footer.hidden = false;

  if (sidebarOpen) {
    toggleBtn.classList.add('sidebar-active');
    sidebarLabel.textContent = 'Hide Sidebar';
  } else {
    sidebarLabel.textContent = 'Show Sidebar';
  }

  toggleBtn.addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'TOGGLE_SIDEBAR' });
    window.close();
  });

  document.getElementById('shortcut-kbd').addEventListener('click', () => {
    chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
    window.close();
  });

  // ── Shortcut assignment detection ────────────────────────────────
  const commands = await chrome.commands.getAll();
  const toggleCmd = commands.find(c => c.name === 'toggle-sidebar');
  if (toggleCmd?.shortcut) {
    document.getElementById('shortcut-kbd').textContent = toggleCmd.shortcut;
  } else {
    document.getElementById('shortcut-warning').hidden = false;
    document.getElementById('shortcut-fix-btn').addEventListener('click', () => {
      chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
      window.close();
    });
  }

  // ── 12. Initial render ───────────────────────────────────────────
  switchToTab(sidebarMode);

})();
