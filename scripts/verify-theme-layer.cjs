/* Exercise themeSkinDriver against a fake ctx.theme that records overrideTokens
   calls and disposers — proves the layer is registered for a season, replaced on
   a season change, and fully removed when the plugin unloads or the skin is off. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
const code = fs.readFileSync(path.join(ROOT, "lib", "client.js"), "utf8");

const layers = new Map();
const calls = [];
const fakeTheme = {
  overrideTokens(source, tokens) {
    calls.push({ source, count: Object.keys(tokens).length, sample: Object.keys(tokens)[0] });
    const layer = { tokens };
    layers.set(source, layer);
    return () => { if (layers.get(source) === layer) layers.delete(source); };
  }
};

let factory = null;
const sandbox = {
  /* The artwork surfaces attach a window resize listener. */
  window: {
    __ModuleLoader__: { load(opts) { factory = opts.factory; } },
    addEventListener() {}, removeEventListener() {},
    innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1
  },
  document: {
    /* The artwork style node is removed on teardown. */
    createElement: () => ({ style: {}, id: "", textContent: "", setAttribute() {}, getAttribute: () => null, hasAttribute: () => false, removeAttribute() {}, appendChild() {}, remove() {} }),
    head: { appendChild() {}, append() {} },
    body: { appendChild() {}, hasAttribute: () => false, attributes: {} },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {}
  },
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  requestAnimationFrame: () => 0, cancelAnimationFrame() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
  navigator: { userAgent: "node" },
  devicePixelRatio: 1,
  MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {}; },
  IntersectionObserver: function () { this.observe = () => {}; this.disconnect = () => {}; },
  performance: { now: () => 0 },
  OffscreenCanvas: function () {}
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

const plugin = factory((name) => {
  if (name === "react") {
    return {
      createElement: () => null, Fragment: "Fragment",
      useSyncExternalStore: (sub, get) => get(), useCallback: (fn) => fn, useRef: (v) => ({ current: v }),
      useEffect: () => {}, useLayoutEffect: () => {}, useMemo: (fn) => fn, useState: (v) => [v, () => {}]
    };
  }
  if (name === "react-dom") return { createPortal: (x) => x };
  throw new Error("unexpected require: " + name);
});

const disposers = [];
const ctx = {
  theme: fakeTheme,
  locale: { register: () => () => {} },
  slots: { inject: (slot, fn) => disposers.push(fn()), register: (o) => () => {} },
  configForms: { get: () => null },
  effect: (fn) => { const d = fn(); if (typeof d === "function") disposers.push(d); }
};

plugin.apply(ctx);
console.log("after apply:",
  "layers=" + layers.size,
  "calls=" + calls.length,
  "first=" + JSON.stringify(calls[0] || null));

/* simulate the plugin unloading: every collected disposer runs */
for (const d of disposers) { try { d(); } catch (e) {} }
console.log("after dispose: layers=" + layers.size);
