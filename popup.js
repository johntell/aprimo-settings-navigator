// popup.js — Aprimo Settings Navigator

(async () => {
  // ── 1. Get active tab ────────────────────────────────────────────
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url ?? '';

  // ── 2. Parse URL and check it's a supported Aprimo/brand-portal page ──
  let hostname = '';
  let currentPath = '/';
  try {
    const u = new URL(url);
    hostname = u.hostname;
    currentPath = u.pathname + u.hash;
  } catch (_) {}

  const isSupportedHost = /\.aprimo\.com$/.test(hostname) || /\.demobrandportal\.com$/.test(hostname);
  const isSupportedPath = ['/dam', '/MarketingOps', '/Assets', '/System'].some(p => currentPath.startsWith(p));

  if (!isSupportedHost || !isSupportedPath) {
    document.getElementById('not-aprimo-msg').hidden = false;
    return;
  }

  // ── 3. Derive DAM / Operations base URLs from the current hostname ──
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
    const m = h.match(/^(trial\d+)\.(?:dam\.)?aprimo\.com$/);
    return m ? `trial${m[1]}` : h;
  }

  const { dam: damBase, ops: opsBase } = getBaseUrls(hostname);

  // ── 4. Environment badge ─────────────────────────────────────────
  document.getElementById('trial-badge').textContent = getEnvLabel(hostname);

  // ── 5. Nav items ─────────────────────────────────────────────────
  const { navItems } = await chrome.runtime.sendMessage({ type: 'GET_NAV_ITEMS' });

  const navList = document.getElementById('nav-list');
  navList.hidden = false;

  const tabOrigin = new URL(url).origin;

  const exactPaths = new Set(['/dam', '/dam/']);

  navItems.forEach((item, idx) => {
    const btn = document.createElement('button');
    btn.className = 'nav-btn';

    const dest = (item.domain === 'marketingops' ? opsBase : damBase) + item.path;

    // Active detection: check both origin match and path match
    const itemOrigin = new URL(item.domain === 'marketingops' ? opsBase : damBase).origin;
    const domainMatches = tabOrigin === itemOrigin;
    const isCurrent = domainMatches && (
      exactPaths.has(item.path)
        ? (currentPath === item.path || currentPath === item.path.replace(/\/$/, '') || currentPath === item.path.replace(/\/?$/, '/'))
        : currentPath.startsWith(item.path)
    );

    if (isCurrent) btn.classList.add('is-current');

    btn.innerHTML = `
      <span class="nav-icon">${item.icon}</span>
      <span class="nav-label">${item.label}</span>
      <span class="nav-arrow">↗</span>
    `;

    btn.addEventListener('click', () => {
      chrome.tabs.update(tab.id, { url: dest });
      window.close();
    });

    navList.appendChild(btn);

    // Render divider after the last item in a consecutive dividerAfter group
    if (item.dividerAfter && idx < navItems.length - 1 && !navItems[idx + 1].dividerAfter) {
      const hr = document.createElement('hr');
      hr.className = 'nav-divider';
      navList.appendChild(hr);
    }
  });

  // ── 6. Sidebar toggle state ──────────────────────────────────────
  const storageKey = `sidebar_open_${tab.id}`;
  const stored = await chrome.storage.session.get(storageKey);
  let sidebarOpen = stored[storageKey] ?? false;

  const footer       = document.getElementById('footer');
  const toggleBtn    = document.getElementById('sidebar-toggle-btn');
  const sidebarLabel = document.getElementById('sidebar-label');
  footer.hidden = false;

  function renderToggleBtn(isOpen) {
    if (isOpen) {
      toggleBtn.classList.add('sidebar-active');
      sidebarLabel.textContent = 'Hide Sidebar';
    } else {
      toggleBtn.classList.remove('sidebar-active');
      sidebarLabel.textContent = 'Show Sidebar';
    }
  }

  renderToggleBtn(sidebarOpen);

  toggleBtn.addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'TOGGLE_SIDEBAR' });
    window.close();
  });

})();
