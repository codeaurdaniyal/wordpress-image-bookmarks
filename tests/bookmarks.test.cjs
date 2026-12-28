const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const code = readFileSync(require.resolve('../assets/bookmarks.js'), 'utf8');

class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attrs = {};
    this.events = {};
    this.dataset = {};
  }
  append(...children) { this.children.push(...children); }
  before(other) { this.frame = other; }
  replaceChildren(...children) { this.children = children; }
  setAttribute(k, v) { this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k]; }
  addEventListener(event, fn) { this.events[event] = fn; }
  click(event = {}) { this.events.click(event); }
  closest() { return null; }
  focus() { this.focused = true; }
  scrollIntoView() { this.scrolled = true; }
  showModal() { this.open = true; }
  close() { this.open = false; this.events.close(); }
  find(cls) {
    if (this.className === cls) return this;
    for (const child of this.children) {
      const result = child.find(cls);
      if (result) return result;
    }
  }
}

function render({ storage = new Map(), images = ['/uploads/rose.jpg'], blocked = false } = {}) {
  const location = new URL('https://example.org/garden/?utm_source=test&lang=en');
  const window = new Element();
  window.WIBSettings = { home: location.origin + '/', uploads: '/uploads/' };
  const document = new Element();
  document.body = new Element('body');
  document.baseURI = location.href;
  document.createElement = tag => new Element(tag);
  document.createElementNS = (_, tag) => new Element(tag);
  const photos = images.map(src => {
    const img = new Element('img');
    img.dataset.wibPost = '23';
    img.className = 'wp-image-8';
    img.alt = 'Garden rose';
    img.setAttribute('src', src);
    return img;
  });
  document.querySelectorAll = () => photos;
  document.getElementById = id => photos.find(img => img.frame?.id === id)?.frame;
  const localStorage = {
    getItem: k => storage.get(k),
    setItem(k, value) {
      if (blocked) throw new Error('No space');
      storage.set(k, value);
    }
  };
  vm.runInNewContext(code, { window, document, location, localStorage, URL, URLSearchParams });
  const find = cls => document.body.find('wib-' + cls);
  return { photos, window, find, location, dialog: document.body.children[1] };
}

test('save survives navigation and removal clears the originating pin', () => {
  const storage = new Map();
  render({ storage }).photos[0].frame.find('wib-pin').click();
  const { photos, find, dialog } = render({ storage });
  assert.equal(find('count').textContent, '1');
  const pin = photos[0].frame.find('wib-pin');
  assert.equal(pin.attrs['aria-pressed'], 'true');
  find('trigger').click();
  find('thumb').click();
  assert.equal(dialog.open, true);
  assert.equal(find('primary').href, 'https://example.org/garden/?lang=en#wib-23-a8');
  find('remove').click();
  assert.equal(dialog.open, false);
  assert.equal(pin.attrs['aria-pressed'], 'false');
  assert.equal(storage.get('wib:v1:/'), '[]');
});

test('repeated images get unique targets and the preview jumps to the correct one', () => {
  const { photos, find, location } = render({ images: ['/uploads/a.jpg', '/uploads/a.jpg'] });
  assert.equal(photos[1].frame.id, 'wib-23-a8-2');
  photos[1].frame.find('wib-pin').click();
  find('trigger').click();
  find('thumb').click();
  find('primary').click({ preventDefault() {} });
  assert.equal(location.hash, '#wib-23-a8-2');
  assert.equal(photos[1].frame.scrolled, true);
  assert.ok(!photos[0].frame.scrolled);
  assert.equal(find('tray').hidden, true);
});

test('external, unsupported and out-of-directory images are skipped', () => {
  const { photos } = render({ images: ['https://example.net/uploads/a.jpg', '/uploads/file.svg',
    '/uploads/../logo.png', 'data:image/png;base64,abc', '/uploads/image.avif'] });
  assert.deepEqual(photos.map(img => !!img.frame), [false, false, false, false, true]);
});

test('corrupt data and foreign navigation URLs are ignored', () => {
  const item = { id: 'wib-23-a8', src: '/uploads/rose.jpg', label: 'Rose', page: '//example.net/#wib-23-a8' };
  for (const value of ['{', JSON.stringify([item]), 'null']) {
    const storage = new Map([['wib:v1:/', value]]);
    assert.equal(render({ storage }).find('count').textContent, '0');
  }
});

test('other tabs refresh after saves and clearing site storage', () => {
  const storage = new Map();
  const tab = render({ storage, images: [] });
  render({ storage }).photos[0].frame.find('wib-pin').click();
  tab.window.events.storage({ key: 'wib:v1:/' });
  assert.equal(tab.find('count').textContent, '1');
  storage.clear();
  tab.window.events.storage({ key: null });
  assert.equal(tab.find('count').textContent, '0');
});

test('storage failure keeps the selection in memory and warns the reader', () => {
  const { photos, find } = render({ blocked: true });
  photos[0].frame.find('wib-pin').click();
  assert.equal(find('count').textContent, '1');
  assert.match(find('note').textContent, /only on this page/);
});
