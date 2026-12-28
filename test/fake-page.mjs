// A page without a browser, for running the real settings page and the real numbers of the board in Node. Elements remember what is put in them and find
// whatever they are asked for; nothing is drawn or parsed. api: the answers of the server, 'GET portfolio' → function or value; every request ends up in `asked`
export const asked = [];
export const lines = [];
const noop = () => {};
/* a drawing surface where everything is allowed and nothing happens */
const surface = () =>
  new Proxy(noop, {
    get: (t, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'width' ? 1 : (t[k] ?? surface())),
    apply: () => surface(),
    set: () => true,
  });
export class El extends EventTarget {
  found = new Map();
  dataset = {};
  style = { setProperty: noop };
  attributes = {};
  innerHTML = '';
  textContent = '';
  clientWidth = 0;
  offsetHeight = 0;
  classList = {
    list: new Set(),
    add: (...c) => c.forEach((x) => this.classList.list.add(x)),
    remove: noop,
    toggle: noop,
    contains: () => false,
  };
  querySelector(q) {
    if (/sheet|data-f=|data-look/.test(q)) return null;
    if (!this.found.has(q)) this.found.set(q, new El());
    return this.found.get(q);
  }
  querySelectorAll = () => [];
  getContext = (kind) => (kind === '2d' ? surface() : null);
  getBoundingClientRect = () => ({ top: 0, bottom: 0, left: 0, width: 0, height: 0 });
  setAttribute(k, v) {
    this.attributes[k] = v;
  }
  removeAttribute(k) {
    delete this.attributes[k];
  }
  hasAttribute = (k) => k in this.attributes;
  closest = () => null;
  contains = (x) => x === this;
  matches = () => false;
  append(...a) {
    for (const x of a) if (x instanceof El) x.parentNode = this;
  }
  replaceChildren = noop;
  remove = noop;
  focus = noop;
}
export function page(api, address = 'http://board.test/') {
  const doc = new El();
  Object.assign(doc, {
    documentElement: Object.assign(new El(), { dataset: { server: '' } }),
    body: new El(),
    head: new El(),
    activeElement: null,
    hidden: true,
    createElement: () => new El(),
    getElementById: (i) => doc.querySelector('#' + i),
  });
  /* the board's own canvas can draw everything; the painting behind the settings does without */
  doc.getElementById('gl').getContext = surface;
  class Watcher {
    observe() {}
    disconnect() {}
  }
  const every = setInterval;
  Object.assign(globalThis, {
    document: doc,
    window: globalThis,
    location: Object.assign(new URL(address), {
      reload: () => asked.push('reload'),
      replace: (u) => asked.push('go ' + u),
    }),
    matchMedia: () => ({ matches: true, addEventListener: noop }),
    ResizeObserver: Watcher,
    IntersectionObserver: Watcher,
    CSS: { escape: String },
    /* no test waits for the clocks of a page */
    setInterval: (...a) => every(...a).unref(),
    EventSource: class extends EventTarget {
      readyState = 1;
      constructor() {
        super();
        lines.push(this);
      }
      say(name, data) {
        this.dispatchEvent(Object.assign(new Event(name), { data: JSON.stringify(data) }));
      }
      close() {}
    },
    fetch: async (url, { method = 'GET', body } = {}) => {
      const u = new URL(url, address),
        name = method + ' ' + u.pathname.replace('/api/', '');
      asked.push(name);
      const a = api[name],
        r = typeof a === 'function' ? await a(u, body && JSON.parse(body)) : a;
      return r instanceof Response ? r : r ? Response.json(r) : Response.json({}, { status: 404 });
    },
  });
  globalThis.addEventListener ??= noop;
  return doc;
}
/** waits until f gives something */
export async function until(f, ms = 4000) {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 10))) {
    const x = f();
    if (x) return x;
  }
  throw new Error('waited too long for ' + f);
}
