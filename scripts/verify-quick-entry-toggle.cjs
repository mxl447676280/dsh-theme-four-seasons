/* Regression for: "quick entry disappears when hidden then re-enabled".
   Cause: ComposerQuickEntry returned null BEFORE a useEffect, so toggling
   showQuickEntry changed the number of hooks between renders, React threw
   "Rendered fewer hooks than expected" and the slot rendered nothing.

   This harness counts hook calls per render across the hide → show transition.
   The count must stay constant; a change is the signature of the bug. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
const bundle = fs.readFileSync(path.join(ROOT, "lib", "client.js"), "utf8");

let hookCallsThisRender = 0;
const hooks = [];
let hookIndex = 0;
const React = {
  createElement: function (type, props) { return { type: type, props: props || {}, children: [].slice.call(arguments, 2) }; },
  useState: function (init) {
    hookCallsThisRender++;
    var i = hookIndex++;
    if (i >= hooks.length) hooks.push({ value: typeof init === "function" ? init() : init });
    return [hooks[i].value, function (next) { hooks[i].value = next; }];
  },
  useEffect: function () { hookCallsThisRender++; },
  useRef: function (v) {
    hookCallsThisRender++;
    var i = hookIndex++;
    if (i >= hooks.length) hooks.push({ current: v });
    return hooks[i];
  },
  useCallback: function (fn) { return fn; },
  useMemo: function (fn) { return fn(); },
  useLayoutEffect: function () {},
  useSyncExternalStore: function (a, b) { return b(); },
  Fragment: "Fragment"
};

let factory = null;
const sandbox = {
  window: { __ModuleLoader__: { load: function (o) { factory = o.factory; } } },
  document: {
    createElement: function () { return { style: {}, setAttribute: function () {}, appendChild: function () {} }; },
    head: { appendChild: function () {}, append: function () {} },
    body: { appendChild: function () {}, hasAttribute: function () { return false; }, attributes: [] },
    getElementById: function () { return null; }, querySelector: function () { return null; },
    querySelectorAll: function () { return []; }, addEventListener: function () {}, removeEventListener: function () {}
  },
  console: console, setTimeout: setTimeout, clearTimeout: clearTimeout, setInterval: setInterval,
  clearInterval: clearInterval, requestAnimationFrame: function () { return 0; }, cancelAnimationFrame: function () {},
  matchMedia: function () { return { matches: false, addEventListener: function () {}, removeEventListener: function () {}, addListener: function () {}, removeListener: function () {} }; },
  navigator: { userAgent: "node" }, devicePixelRatio: 1,
  MutationObserver: function () { this.observe = function () {}; this.disconnect = function () {}; },
  IntersectionObserver: function () { this.observe = function () {}; this.disconnect = function () {}; },
  performance: { now: function () { return 0; } }, OffscreenCanvas: function () {}
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(bundle, sandbox);

const plugin = factory(function (name) {
  if (name === "react") return React;
  if (name === "react-dom") return { createPortal: function (x) { return x; } };
  throw new Error("unexpected require " + name);
});

let Quick = null;
plugin.apply({
  theme: { overrideTokens: function () { return function () {}; } },
  locale: { register: function () { return function () {}; } },
  slots: {
    inject: function (slot, fn) { fn(); },
    register: function (o, c) { if (o.name === "conversation.input.left") Quick = c; return function () {}; }
  },
  configForms: { get: function () { return null; } },
  effect: function (fn) { return fn(); }
});
if (!Quick) throw new Error("quick entry not registered");

function renderShowQuick(show) {
  var form = {
    subscribe: function () { return function () {}; },
    getSnapshot: function () { return { status: "ready", value: { showQuickEntry: show } }; },
    mutate: function () {}
  };
  hookCallsThisRender = 0; hookIndex = 0;
  var out = Quick({ configForm: form });
  return { hooks: hookCallsThisRender, hidden: out === null };
}

const on1 = renderShowQuick(true);
const off = renderShowQuick(false);
const on2 = renderShowQuick(true);

console.log("显示时 hook 数:", on1.hooks, "hidden:", on1.hidden);
console.log("关闭时 hook 数:", off.hooks, "hidden:", off.hidden);
console.log("再次显示 hook 数:", on2.hooks, "hidden:", on2.hidden);

const ok = on1.hooks === off.hooks && off.hooks === on2.hooks && off.hidden === true && on1.hidden === false && on2.hidden === false;
console.log(ok ? "\n通过：切换前后 hook 数一致，重新打开能正常渲染" : "\n存在问题：hook 数随可见性变化");
process.exit(ok ? 0 : 1);
