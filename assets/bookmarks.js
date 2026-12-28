/* SPDX-License-Identifier: GPL-2.0-or-later */
(() => {
  'use strict';

  const config = window.WIBSettings;
  if (!config || document.getElementById('wib-shelf')) return;

  const home = new URL(config.home, document.baseURI);
  const uploads = new URL(config.uploads, home);
  const storeKey = 'wib:v1:' + home.pathname;
  const pins = new Map();
  let persistent = true;
  let selected = null;

  function uploadPath(value) {
    if (!value) return null;
    try {
      const url = new URL(value, document.baseURI);
      if (!['http:', 'https:'].includes(url.protocol) || url.origin !== location.origin ||
          url.origin !== uploads.origin || !url.pathname.startsWith(uploads.pathname) ||
          !/\.(?:avif|gif|jpe?g|png|webp)$/i.test(url.pathname)) return null;
      return url.pathname;
    } catch {
      return null;
    }
  }

  function read() {
    const entries = new Map();
    let value;
    try {
      value = localStorage.getItem(storeKey);
    } catch {
      persistent = false;
      return entries;
    }
    if (!value) return entries;
    try {
      const data = JSON.parse(value);
      if (!Array.isArray(data)) return entries;
      for (const item of data) {
        if (!item || typeof item.id !== 'string' || !/^wib-\d+-[a-z0-9-]+$/.test(item.id) ||
            typeof item.label !== 'string' || typeof item.src !== 'string' ||
            uploadPath(item.src) !== item.src || typeof item.page !== 'string') continue;
        try {
          const url = new URL(item.page, home);
          if (url.origin === location.origin && url.pathname.startsWith(home.pathname) &&
              url.hash === '#' + item.id && !url.username && !url.password) {
            entries.set(item.id, { ...item, page: url.href });
          }
        } catch { /* Ignore a malformed entry without discarding other saves. */ }
      }
    } catch { /* A corrupt collection can be replaced by the next save. */ }
    return entries;
  }

  let saved = read();

  function element(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }

  function icon(kind, filled = false) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('fill', filled ? 'currentColor' : 'none');
    path.setAttribute('d', kind === 'close' ? 'M6 6l12 12M18 6 6 18' : 'M6 3h12v18l-6-4-6 4z');
    svg.append(path);
    return svg;
  }

  function button(cls, label, handler) {
    const control = element('button', cls);
    control.type = 'button';
    control.setAttribute('aria-label', label);
    control.addEventListener('click', handler);
    return control;
  }

  const shelf = element('div', 'wib-ui');
  shelf.id = 'wib-shelf';
  const tray = element('section', 'wib-tray');
  tray.id = 'wib-tray';
  tray.hidden = true;
  tray.setAttribute('aria-label', 'Saved images');
  const trigger = button('wib-trigger', 'Saved images', () => panel(tray.hidden));
  trigger.setAttribute('aria-controls', tray.id);
  trigger.setAttribute('aria-expanded', 'false');
  const count = element('span', 'wib-count');
  trigger.append(icon('bookmark'), count);
  const header = element('div', 'wib-header');
  const close = button('wib-round', 'Close saved images', () => panel(false));
  close.append(icon('close'));
  header.append(element('strong', '', 'Saved images'), close);
  const list = element('div', 'wib-list');
  const note = element('div', 'wib-note');
  note.setAttribute('role', 'status');
  tray.append(header, list, note);
  shelf.append(trigger, tray);

  const dialog = element('dialog', 'wib-ui');
  dialog.id = 'wib-preview';
  dialog.setAttribute('aria-labelledby', 'wib-title');
  const top = element('div', 'wib-header');
  const title = element('strong');
  title.id = 'wib-title';
  const dismiss = button('wib-round', 'Close preview', () => dialog.close());
  dismiss.append(icon('close'));
  top.append(title, dismiss);
  const full = element('img');
  const actions = element('div', 'wib-actions');
  const remove = button('wib-remove', 'Remove from saved', () => {
    const item = selected;
    dialog.close();
    if (item && saved.has(item.id)) toggle(item);
    close.focus();
  });
  remove.textContent = 'Remove';
  const go = element('a', 'wib-primary', 'View in post');
  actions.append(remove, go);
  dialog.append(top, full, actions);
  document.body.append(shelf, dialog);

  function panel(open, focus = true) {
    tray.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open) draw();
    if (focus) (open ? close : trigger).focus({ preventScroll: true });
  }

  function preview(item) {
    selected = item;
    title.textContent = item.label;
    full.src = item.src;
    full.alt = item.label;
    go.href = item.page;
    dialog.showModal();
  }

  function draw() {
    const pos = list.scrollTop;
    list.replaceChildren();
    if (!saved.size) {
      list.append(element('p', 'wib-empty', 'Tap the bookmark on a photo in a post to save it here.'));
    }
    for (const item of [...saved.values()].reverse()) {
      const entry = element('div', 'wib-entry');
      const thumb = button('wib-thumb', 'Preview ' + item.label, () => preview(item));
      const img = element('img');
      img.loading = 'lazy';
      img.src = item.src;
      img.alt = '';
      thumb.append(img, element('span', '', item.label));
      const del = button('wib-round', 'Remove ' + item.label, () => {
        toggle(item);
        close.focus({ preventScroll: true });
      });
      del.append(icon('close'));
      entry.append(thumb, del);
      list.append(entry);
    }
    list.scrollTop = pos;
  }

  function paint() {
    for (const [id, pin] of pins) {
      const on = saved.has(id);
      pin.setAttribute('aria-pressed', String(on));
      pin.replaceChildren(icon('bookmark', on));
    }
    count.hidden = !saved.size;
    count.textContent = String(saved.size);
    trigger.setAttribute('aria-label', 'Saved images, ' + saved.size);
    note.textContent = persistent ? 'Saved in this browser' : 'Storage unavailable. Changes last only on this page.';
    if (!tray.hidden) draw();
    if (dialog.open && selected && !saved.has(selected.id)) dialog.close();
  }

  function toggle(item) {
    if (saved.has(item.id)) saved.delete(item.id);
    else saved.set(item.id, item);
    try {
      localStorage.setItem(storeKey, JSON.stringify([...saved.values()]));
      persistent = true;
    } catch {
      persistent = false;
    }
    paint();
  }

  // Retain an image's anchor when other photos in the article are reordered.
  function imageKey(img, src) {
    const attachment = img.className.match(/\bwp-image-(\d+)\b/);
    if (attachment) return 'a' + attachment[1];
    let hash = 0;
    for (const char of src) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
    return 'p' + hash.toString(36);
  }

  function attach(img) {
    const post = img.dataset.wibPost;
    if (!/^\d+$/.test(post) || img.closest('.wib-frame, .wib-skip, button, [aria-hidden="true"]')) return;
    const src = [img.dataset.lazySrc, img.dataset.src, img.getAttribute('src')].map(uploadPath).find(Boolean);
    if (!src) return;
    const media = img.closest('picture') || img;
    const link = media.closest('a');
    if (link && (link.querySelectorAll('img').length !== 1 || link.textContent.trim())) return;
    const host = link || media;
    const base = 'wib-' + post + '-' + imageKey(img, src);
    let id = base;
    for (let n = 2; document.getElementById(id); n++) id = base + '-' + n;
    const page = new URL(location.href);
    page.search = '';
    const params = new URLSearchParams(location.search);
    for (const key of ['p', 'page', 'page_id', 'lang']) {
      if (params.has(key)) page.searchParams.set(key, params.get(key));
    }
    page.hash = id;
    const label = img.alt.trim() || img.closest('figure')?.querySelector('figcaption')?.textContent.trim() || document.title;
    const item = { id, src, page: page.href, label: label.slice(0, 160) };
    const frame = element('span', 'wib-frame');
    frame.id = id;
    frame.tabIndex = -1;
    host.before(frame);
    frame.append(host);
    const pin = button('wib-pin', 'Bookmark ' + item.label, () => toggle(item));
    frame.append(pin);
    pins.set(id, pin);
  }

  function jump() {
    const id = location.hash.slice(1);
    if (!pins.has(id)) return;
    const frame = document.getElementById(id);
    frame.focus({ preventScroll: true });
    frame.scrollIntoView({ block: 'start' });
  }

  document.querySelectorAll('img[data-wib-post]').forEach(attach);
  paint();
  if (pins.has(location.hash.slice(1))) requestAnimationFrame(jump);
  go.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !selected || !pins.has(selected.id)) return;
    event.preventDefault();
    const id = selected.id;
    dialog.close();
    panel(false, false);
    if (location.hash !== '#' + id) location.hash = id;
    jump();
  });
  dialog.addEventListener('close', () => { if (!dialog.open) selected = null; });
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !dialog.open && !tray.hidden) panel(false);
  });
  document.addEventListener('pointerdown', event => {
    if (!tray.hidden && !dialog.open && !shelf.contains(event.target)) panel(false, false);
  });
  function sync() {
    if (!persistent) return;
    saved = read();
    paint();
  }
  window.addEventListener('storage', event => { if (!event.key || event.key === storeKey) sync(); });
  window.addEventListener('pageshow', event => { if (event.persisted) sync(); });
})();
