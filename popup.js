// popup.js — Aprimo Settings Navigator

(async () => {
  // ── 1. Get active tab ────────────────────────────────────────────
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url ?? '';

  // ── 2. Check if we're on an Aprimo trial page (DAM or MarketingOps) ──
  // Matches both trial*.dam.aprimo.com and trial*.aprimo.com
  const match = url.match(/^https:\/\/trial(\d+)\.(?:dam\.)?aprimo\.com(\/[^?#]*)?(#[^?]*)?/);

  if (!match) {
    document.getElementById('not-aprimo-msg').hidden = false;
    return;
  }

  const trialNum    = match[1];                          // e.g. "117"
  const currentPath = (match[2] ?? '/') + (match[3] ?? ''); // pathname + hash

  // ── 3. Trial badge ───────────────────────────────────────────────
  document.getElementById('trial-badge').textContent = `trial${trialNum}`;

  // ── 4. Nav items ─────────────────────────────────────────────────
  const { navItems } = await chrome.runtime.sendMessage({ type: 'GET_NAV_ITEMS' });

  const navList = document.getElementById('nav-list');
  navList.hidden = false;

  for (const item of navItems) {
    const btn = document.createElement('button');
    btn.className = 'nav-btn';

    // Determine if this nav item matches the current page
    // Only consider DAM items current on a DAM URL, and marketingops items on a marketingops URL
    const isOnDam = /\.dam\.aprimo\.com/.test(url);
    const domainMatches = item.domain === 'marketingops' ? !isOnDam : isOnDam;
    const exactPaths = new Set(['/dam', '/dam/']);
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
      const dest = item.domain === 'marketingops'
        ? `https://trial${trialNum}.aprimo.com${item.path}`
        : `https://trial${trialNum}.dam.aprimo.com${item.path}`;
      chrome.tabs.update(tab.id, { url: dest });
      window.close();
    });

    navList.appendChild(btn);
  }

  // ── 5. Sidebar toggle state ──────────────────────────────────────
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
