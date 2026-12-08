(function () {
  'use strict';

  // Only act when the top-level page is Marketing Ops (any aprimo.com host).
  // Frames are matched by their own URL, and the classic forms live under /Aprimo/,
  // so check the top page rather than this frame.
  function inMarketingOps() {
    try {
      return window.top.location.pathname.toLowerCase().includes('/marketingops/');
    } catch (e) {
      // Cross-origin top page: fall back to this frame and its referrer.
      return /\/marketingops\//i.test(location.pathname) || /\/marketingops\//i.test(document.referrer);
    }
  }
  if (!inMarketingOps()) return;

  // Guard against running twice in the same frame (e.g. a duplicate install).
  if (window.__aprimoPopoutLoaded) return;
  window.__aprimoPopoutLoaded = true;

  // ---------------- CONFIG ----------------
  // url: {id} is replaced with the selected option's value.
  const TARGETS = [
    { name: 'Data Collection Template', idPattern: /^fielddct_jsID\d+$/,
      url: '/MarketingOps/#/mo?ID={id}&PageID=12148&Mode=2' },
    { name: 'Checklist', idPattern: /^fieldchecklist_jsID\d+$/,
      url: '/MarketingOps/#/mo?ID={id}&PageID=12090&Mode=2' },
    // Multi-select list box: one "Open selected" button appears under it.
    { name: 'Extended Attribute', idPattern: /^fieldLeftFields_S$/,
      url: '/MarketingOps/#/management/ExtendedAttributes?PageID=12295&ID={id}&Mode=2' },
  ];
  // ----------------------------------------

  const clean = (s) => (s || '').replace(/[\s\u00a0]+/g, ' ').trim();
  const isNegative = (v) => /^\s*-/.test(String(v)); // negative ids are system fields: no link
  const widgets = new WeakMap(); // select -> { wrap }

  function targetFor(select) {
    if (!select.id) return null;
    if (select.id.includes('ROWYYY') || select.closest('[id^="DynamicRowTemplateTable"]')) return null;
    return TARGETS.find((t) => t.idPattern.test(select.id)) || null;
  }

  function chosen(select) {
    const opts = select.multiple
      ? Array.from(select.selectedOptions)
      : [select.options[select.selectedIndex]];
    return opts.filter((o) => o && o.value !== '' && !isNegative(o.value));
  }

  // Ask the extension (bridge.js -> background.js) to open the tab. This avoids pop-up
  // blockers and any window.open overrides in Aprimo's own scripts.
  function openTab(url) {
    console.log('[aprimo-popout] opening', url);
    window.postMessage({ source: 'aprimo-config-links', type: 'open-tab', url: url }, '*');
  }

  function openOption(opt, target) {
    if (isNegative(opt.value)) return;
    const url = new URL(target.url.replace('{id}', encodeURIComponent(opt.value)), location.href).href;
    openTab(url);
  }

  function makeButton(label, title, onClick, doc) {
    const btn = (doc || document).createElement('span');
    btn.textContent = label;
    btn.title = title;
    btn.setAttribute('role', 'button');
    btn.style.cssText =
      'display:inline-block;padding:0 4px;cursor:pointer;font-size:13px;line-height:16px;' +
      'border:1px solid #008080;border-radius:3px;color:#008080;background:#fff;user-select:none;';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    });
    return btn;
  }

  function refresh(select, target) {
    const w = widgets.get(select);
    if (!w) return;

    if (!select.multiple) {
      // Single dropdown: button always there, dimmed when nothing is selected.
      const opts = chosen(select);
      w.wrap.style.opacity = opts.length ? '1' : '0.35';
      w.wrap.firstChild.title = opts.length ? 'Open "' + clean(opts[0].text) + '" in a new tab' : '';
      return;
    }

    // List box: a single button that opens the selected option(s); dimmed when none is selected.
    const opts = chosen(select);
    w.wrap.style.opacity = opts.length ? '1' : '0.35';
    const btn = w.wrap.firstChild;
    btn.textContent = opts.length > 1 ? '\u2197 Open selected (' + opts.length + ')' : '\u2197 Open selected';
    btn.title = opts.length
      ? 'Open in new tab: ' + opts.map((o) => clean(o.text)).join(', ')
      : 'Select one or more values to open';
  }

  function attach(select, target) {
    if (widgets.has(select)) return;
    let wrap;

    if (select.multiple) {
      wrap = document.createElement('div');
      wrap.style.cssText = 'margin-top:3px;';
      wrap.appendChild(makeButton('↗ Open selected', '', () => {
        chosen(select).forEach((o) => openOption(o, target));
      }));
      select.insertAdjacentElement('afterend', wrap);
    } else {
      const td = select.closest('td');
      if (!td) return;
      wrap = document.createElement('td');
      wrap.style.cssText = 'vertical-align:middle;padding-left:2px;padding-right:8px;white-space:nowrap;';
      wrap.appendChild(makeButton('\u2197', '', () => {
        const o = chosen(select)[0];
        if (o) openOption(o, target);
      }));
      td.insertAdjacentElement('afterend', wrap);
    }

    widgets.set(select, { wrap });
    console.log('[aprimo-popout] attached to', select.id, 'in frame', location.href);

    select.addEventListener('change', () => refresh(select, target));
    if (select.multiple) {
      new MutationObserver(() => refresh(select, target)).observe(select, { childList: true });
    }
    refresh(select, target);
  }


  // ---------------- TREE FINDER ----------------
  // Works on any ComponentArt tree. Each "ctx" says which document/window/tree to use.
  const MAX_RESULTS = 20;
  const FINDER_LINK_TARGET = 'Extended Attribute'; // which TARGETS entry the open-in-tab button uses

  // Tree on the Available side of the dual select (in the page itself).
  const AVAILABLE_TREE = { treeId: 'LeftFields_A', place: 'after', width: 380, action: 'Find', links: true };

  // Tree inside the Attribute dropdown. Aprimo creates this iframe on click and rewrites it each time.
  const DROPDOWN_FRAME_ID = 'CIFrameAttributeSelectDiv';
  const DROPDOWN_TREE = { treeId: 'fieldAttributeTree', place: 'before', action: 'Select', links: false, overlay: true, autofocus: true };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function waitFor(fn, timeout = 2000) {
    const start = Date.now();
    for (;;) {
      const v = fn();
      if (v) return v;
      if (Date.now() - start > timeout) return null;
      await sleep(50);
    }
  }

  // Storage entry layout: [nodeId, parentIndex, [childIndexes], text, value, ...]
  // The array index is the number used in the DOM ids (<treeId>_item_<index>).
  function treeStore(ctx) {
    let st = ctx.win['ComponentArt_Storage_' + ctx.treeId];
    if (!st) {
      const keys = Object.keys(ctx.win).filter((k) => k.indexOf('ComponentArt_Storage_') === 0);
      if (keys.length === 1) st = ctx.win[keys[0]]; // only one tree on the page: use it
    }
    return st && st.length ? st : null;
  }

  function nodeText(store, i) { return clean(store[i][3]); }
  function nodeValue(store, i) {
    const e = store[i];
    if (e[4] != null && e[4] !== '') return String(e[4]);
    // Some trees keep the value only in the entry's last slot.
    const last = e[e.length - 1];
    return typeof last === 'string' ? last : '';
  }
  // Every number in the node value, in order: "<<9952:2801>>" -> ["9952","2801"].
  function nodeNums(store, i) { return nodeValue(store, i).match(/-?\d+/g) || []; }
  // The id part of a node value: "<<9952:2801>>" -> "2801" (the last number); a plain "2701" stays "2701".
  function nodeId(store, i) {
    const nums = nodeNums(store, i);
    return nums.length ? nums[nums.length - 1] : nodeValue(store, i).trim();
  }

  function pathOf(store, i) {
    const names = [];
    for (let p = store[i][1], g = 0; p >= 0 && store[p] && g < 20; p = store[p][1], g++) {
      names.unshift(nodeText(store, p));
    }
    return names.join(' \u203a ');
  }

  function searchTree(store, q) {
    q = q.trim();
    if (!q) return [];
    const numeric = /^-?\d+$/.test(q);
    const lower = q.toLowerCase();
    const exact = [];
    const partial = [];
    const qNums = q.match(/-?\d+/g) || [];
    // typed "ObjectID:ID" (with or without << >>, any separator)
    const pair = !numeric && qNums.length === 2 && /^[<\s]*-?\d+\s*[:|,;\/ ]\s*-?\d+[>\s]*$/.test(q);
    store.forEach((e, i) => {
      if (!e) return;
      const nums = nodeNums(store, i);
      if (numeric) {
        if (!nums.length) return;
        // exact on the id or the object id; prefix only on the id
        if (nums.includes(q)) exact.push(i);
        else if (nums[nums.length - 1].startsWith(q)) partial.push(i);
      } else if (pair) {
        if (nums.length >= 2 && nums[nums.length - 2] === qNums[0] && nums[nums.length - 1] === qNums[1]) exact.push(i);
      } else if (nodeText(store, i).toLowerCase().includes(lower)) {
        partial.push(i);
      }
    });
    if (!exact.length && !partial.length && (numeric || pair)) {
      // Help diagnose an unexpected value format.
      const sample = [];
      store.forEach((e, i) => { if (e && sample.length < 5 && nodeValue(store, i)) sample.push(nodeValue(store, i)); });
      console.log('[aprimo-popout] no id match for', JSON.stringify(q), '- sample node values:', JSON.stringify(sample));
    }
    return exact.concat(partial);
  }

  async function expandNode(ctx, n) {
    const divId = ctx.treeId + '_item_' + n + '_div';
    const div = ctx.doc.getElementById(divId);
    if (div && div.style.display !== 'none' && div.childElementCount) return; // already open
    const exp = ctx.doc.getElementById(ctx.treeId + '_item_' + n + '_expcol');
    const img = exp && Array.from(exp.querySelectorAll('img')).find((im) => im.style.display !== 'none');
    if (img) img.click();
    await waitFor(() => {
      const d = ctx.doc.getElementById(divId);
      return d && d.childElementCount;
    });
  }

  // Expands the parents, scrolls to the node and clicks it, exactly like a real click.
  async function revealNode(ctx, store, i) {
    const chain = [];
    for (let p = i, g = 0; p >= 0 && store[p] && g < 20; p = store[p][1], g++) chain.unshift(p);
    for (const n of chain.slice(0, -1)) await expandNode(ctx, n);
    const cell = await waitFor(() => ctx.doc.getElementById(ctx.treeId + '_item_' + i + '_cell'));
    if (!cell) return false;
    cell.scrollIntoView({ block: 'nearest' });
    cell.click();
    return true;
  }

  function attachTreeFinder(ctx) {
    const doc = ctx.doc;
    const tree = doc.getElementById(ctx.treeId + '_div');
    if (!tree) return;
    if (tree.parentElement.querySelector('.aprimo-finder')) return;

    const box = doc.createElement('div');
    box.className = 'aprimo-finder';
    box.style.cssText = ctx.overlay
      ? 'position:relative;padding:2px;background:#fff;'
      : 'width:' + ctx.width + 'px;margin-top:4px;margin-bottom:2px;';

    const input = doc.createElement('input');
    input.type = 'text';
    input.placeholder = 'Find by ID or name';
    input.style.cssText = 'width:100%;box-sizing:border-box;';

    const results = doc.createElement('div');
    results.style.cssText = ctx.overlay
      ? 'position:absolute;left:2px;right:2px;top:100%;z-index:50;max-height:220px;overflow:auto;' +
        'background:#fff;border:1px solid #ccc;font-size:11px;display:none;'
      : 'max-height:110px;overflow:auto;font-size:11px;margin-top:3px;';

    box.appendChild(input);
    box.appendChild(results);
    tree.insertAdjacentElement(ctx.place === 'before' ? 'beforebegin' : 'afterend', box);

    // Keep the tree inside a fixed-height iframe: shrink it by the height of the search box.
    if (ctx.place === 'before' && ctx.frameEl) {
      const fh = ctx.frameEl.clientHeight;
      const bh = box.offsetHeight || 26;
      if (fh) tree.style.height = (fh - bh - 2) + 'px';
    }

    const linkTarget = ctx.links ? TARGETS.find((t) => t.name === FINDER_LINK_TARGET) : null;

    function show(on) { if (ctx.overlay) results.style.display = on ? 'block' : 'none'; }

    function message(text) {
      results.textContent = '';
      const m = doc.createElement('div');
      m.textContent = text;
      m.style.cssText = 'color:#999;padding:2px 4px;';
      results.appendChild(m);
      show(true);
    }

    async function choose(store, i) {
      if (!(await revealNode(ctx, store, i))) message('Could not display that node');
      else if (ctx.overlay) { results.textContent = ''; show(false); }
    }

    function render() {
      const q = input.value;
      if (!q.trim()) { results.textContent = ''; show(false); return []; }
      const store = treeStore(ctx);
      if (!store) { message('Tree data not found on this page'); return []; }
      const hits = searchTree(store, q);
      if (!hits.length) { message('No match'); return []; }

      results.textContent = '';
      hits.slice(0, MAX_RESULTS).forEach((i) => {
        const row = doc.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;gap:4px;padding:1px 2px;' +
          (ctx.overlay ? 'cursor:pointer;' : '');

        const label = doc.createElement('span');
        label.style.cssText = 'flex:1;min-width:0;';
        const val = nodeId(store, i);
        label.textContent = (val ? val + ' \u00b7 ' : '') + nodeText(store, i);
        label.title = pathOf(store, i);
        if (ctx.overlay) {
          // Same attribute can sit under several groups: show where this one lives.
          const where = doc.createElement('div');
          where.textContent = pathOf(store, i);
          where.style.cssText = 'font-size:10px;color:#888;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
          label.appendChild(where);
        }
        row.appendChild(label);

        row.appendChild(makeButton(ctx.action, ctx.action + ': ' + pathOf(store, i), () => choose(store, i), doc));

        // Open-in-tab only makes sense for real attributes (positive ids), not system fields.
        if (linkTarget && /^\d+$/.test(val)) {
          row.appendChild(makeButton('\u2197', 'Open ' + nodeText(store, i) + ' in a new tab',
            () => openOption({ value: val }, linkTarget), doc));
        }
        if (ctx.overlay) {
          row.addEventListener('click', () => choose(store, i));
          row.addEventListener('mouseenter', () => { row.style.background = '#e5f2ff'; });
          row.addEventListener('mouseleave', () => { row.style.background = ''; });
        }
        results.appendChild(row);
      });
      if (hits.length > MAX_RESULTS) {
        const more = doc.createElement('div');
        more.textContent = '+' + (hits.length - MAX_RESULTS) + ' more, keep typing';
        more.style.cssText = 'color:#999;padding:2px 4px;';
        results.appendChild(more);
      }
      show(true);
      return hits;
    }

    input.addEventListener('input', render);
    // Don't let the tree's own keyboard handling swallow typing.
    ['keydown', 'keypress', 'keyup'].forEach((ev) => input.addEventListener(ev, (e) => e.stopPropagation()));
    input.addEventListener('keydown', async (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const hits = render();
      const store = treeStore(ctx);
      if (store && hits.length) await choose(store, hits[0]);
    });

    if (ctx.autofocus) setTimeout(() => input.focus(), 0);
    console.log('[aprimo-popout] tree finder attached for', ctx.treeId, 'in', ctx.frameEl ? 'iframe ' + ctx.frameEl.id : location.href);
  }

  // The Attribute dropdown's iframe is created on click and rewritten each time it opens,
  // so watch for it and (re)attach the search box.
  function scanDropdownFrame() {
    // The known Attribute dropdown, plus any other CIFrame* dropdown (e.g. the DATE_ picker).
    const frames = new Set(document.querySelectorAll('iframe[id^="CIFrame"]'));
    const known = document.getElementById(DROPDOWN_FRAME_ID);
    if (known) frames.add(known);
    frames.forEach((frame) => {
      let doc, win;
      try { doc = frame.contentDocument; win = frame.contentWindow; } catch (e) { return; }
      if (!doc || !win) return;
      // Prefer the known tree id; otherwise use any ComponentArt tree that is present in this frame.
      let treeId = doc.getElementById(DROPDOWN_TREE.treeId + '_div') ? DROPDOWN_TREE.treeId : null;
      if (!treeId) {
        const key = Object.keys(win).find((k) =>
          k.indexOf('ComponentArt_Storage_') === 0 && doc.getElementById(k.slice('ComponentArt_Storage_'.length) + '_div'));
        if (key) treeId = key.slice('ComponentArt_Storage_'.length);
      }
      if (!treeId) return;
      attachTreeFinder(Object.assign({}, DROPDOWN_TREE, { treeId, doc, win, frameEl: frame }));
    });
  }
  setInterval(scanDropdownFrame, 300);
  // ----------------------------------------------------------------

  // ---------------- ATTRIBUTE PICKER (custom dropdown: text box + hidden id) ----------------
  // Used by the "Attribute" column in filter rows. The id lives in the hidden *_hdn input.
  const ATTR_PICKER_TARGET = 'Extended Attribute';
  const attrWidgets = new Map(); // txt input -> { cell, btn, hdn, lastLogged }

  // The hidden value is "<<ObjectID:ID>>" (for example <<9952:2801>>). Other shapes are still read
  // for the id alone (no ObjectID), and anything ambiguous is not guessed:
  //   2701   p_2701   id=2701   {"id":2701}   Activity|2701   3|2701
  function attrParse(raw) {
    const v = (raw || '').trim();
    let m;
    if ((m = /^(?:<<)?\s*(-?\d+)\s*:\s*(-?\d+)\s*(?:>>)?$/.exec(v))) return { object: m[1], id: m[2] };
    if ((m = /^[A-Za-z_]*(-?\d+)$/.exec(v))) return { object: null, id: m[1] };
    if ((m = /\bid\b["']?\s*[:=]\s*["']?(-?\d+)/i.exec(v))) return { object: null, id: m[1] };
    if ((m = /^[A-Za-z_ ]+[^A-Za-z0-9_-]+(-?\d+)$/.exec(v))) return { object: null, id: m[1] };
    if ((m = /^\d+\D+?(-?\d+)$/.exec(v))) return { object: null, id: m[1] };
    return null;
  }

  // Opens the Extended Attribute page for what the picker holds (adds &ObjectID= when it is known).
  function openAttrFromPicker(raw, target) {
    const parsed = attrParse(raw);
    if (!parsed || isNegative(parsed.id)) return false;
    const t = parsed.object
      ? Object.assign({}, target, { url: target.url + '&ObjectID=' + encodeURIComponent(parsed.object) })
      : target;
    openOption({ value: parsed.id }, t);
    return true;
  }

  function refreshAttrPicker(txt, w) {
    const raw = (w.hdn.value || '').trim();
    const parsed = attrParse(raw);
    const ok = !!parsed && !isNegative(parsed.id);
    w.cell.style.opacity = ok ? '1' : '0.35';
    if (ok) {
      w.btn.title = 'Open "' + clean(txt.value) + '" in a new tab (id ' + parsed.id +
        (parsed.object ? ', object ' + parsed.object : '') + ')';
    } else if (raw && !parsed) {
      w.btn.title = 'Not opened: hidden value is "' + raw + '" (not a recognised format)';
    } else {
      w.btn.title = '';
    }
    if (raw && !parsed && w.lastLogged !== raw) {
      w.lastLogged = raw;
      console.log('[aprimo-popout] attribute picker value not recognised:', JSON.stringify(raw));
    }
  }

  function attachAttrPicker(txt) {
    if (attrWidgets.has(txt)) return;
    if (txt.id.includes('ROWYYY') || txt.closest('[id^="DynamicRowTemplateTable"]')) return;
    const hdn = document.getElementById(txt.id.replace(/_txt$/, '_hdn'));
    const target = TARGETS.find((t) => t.name === ATTR_PICKER_TARGET);
    const span = txt.closest('span[id$="_span"]');
    const td = (span || txt).closest('td');
    if (!hdn || !target || !td) return;

    const btn = makeButton('\u2197', '', () => {
      if (!openAttrFromPicker(hdn.value, target)) {
        console.log('[aprimo-popout] not opening, hidden value:', JSON.stringify(hdn.value));
      }
    });
    const cell = document.createElement('td');
    cell.style.cssText = 'vertical-align:middle;padding-left:2px;padding-right:8px;white-space:nowrap;width:1%;';
    cell.appendChild(btn);
    td.insertAdjacentElement('afterend', cell); // between the dropdown and the delete icon

    const w = { cell, btn, hdn, lastLogged: null };
    attrWidgets.set(txt, w);
    refreshAttrPicker(txt, w);
  }

  // The picker sets its hidden value from script (no events), so poll lightly.
  setInterval(() => {
    attrWidgets.forEach((w, txt) => {
      if (!txt.isConnected) { attrWidgets.delete(txt); return; }
      refreshAttrPicker(txt, w);
    });
  }, 500);
  // ------------------------------------------------------------------------------------------

  // ---------------- LAYOUT: hide the right pair, enlarge the left pair ----------------
  const LEFT_BOX = { width: '380px', height: '420px' };
  let layoutLogged = false;

  function size(el) {
    if (!el) return;
    el.style.setProperty('width', LEFT_BOX.width, 'important');
    el.style.setProperty('height', LEFT_BOX.height, 'important');
    el.style.setProperty('box-sizing', 'border-box', 'important');
  }

  function applyLayout() {
    const leftSel = document.querySelector('select[id$="LeftFields_S"]');
    const leftTree = document.getElementById('LeftFields_A_div');
    if (!leftSel && !leftTree) return; // not the DCT edit page

    size(leftSel);
    size(leftTree);

    // Rename the "Left Column:" label to "Fields:".
    document.querySelectorAll('span.ed_L, td.tdL span').forEach((el) => {
      if (el.childElementCount === 0 && /^\s*Left Column\b/.test(el.textContent)) {
        el.textContent = el.textContent.replace('Left Column', 'Fields');
      }
    });

    // The whole right-column row (label + both boxes).
    const rightRow = document.getElementById('tr_RightFields');
    if (rightRow) {
      rightRow.style.setProperty('display', 'none', 'important');
      return;
    }

    const rightEls = [
      document.querySelector('select[id$="RightFields_S"]'),
      document.getElementById('RightFields_A_div'),
    ].filter(Boolean);
    if (!layoutLogged) {
      layoutLogged = true;
      console.log('[aprimo-popout] layout: left select', !!leftSel, 'left tree', !!leftTree, 'right parts found', rightEls.length);
    }
    if (!rightEls.length) return;

    // Smallest ancestor holding every right-hand part but nothing from the left pair.
    let box = rightEls[0].parentElement;
    while (box && !rightEls.every((e) => box.contains(e))) box = box.parentElement;
    if (!box || box === document.body || (leftSel && box.contains(leftSel)) || (leftTree && box.contains(leftTree))) return;
    box.style.setProperty('display', 'none', 'important');
  }
  // ------------------------------------------------------------------------------------

  function scan() {
    applyLayout();
    document.querySelectorAll('select[id]').forEach((s) => {
      const t = targetFor(s);
      if (t) attach(s, t);
    });
    document.querySelectorAll(
      'input[id^="DRowsCriteria_AttributeSelect"][id$="_txt"], input[id$="_AttributeSelect_txt"]'
    ).forEach(attachAttrPicker);
    attachTreeFinder(Object.assign({}, AVAILABLE_TREE, { doc: document, win: window }));
  }

  let timer = null;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(scan, 200); })
    .observe(document.documentElement, { childList: true, subtree: true });
  scan();
})();
