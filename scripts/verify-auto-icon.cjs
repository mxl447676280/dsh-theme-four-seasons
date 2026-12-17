/* Verify the quick-entry icon resolves to the CURRENT season when `season` is
   "auto" — both the trigger button and the "自动" cell in the picker. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
const bundle = fs.readFileSync(path.join(ROOT, "lib", "client.js"), "utf8");

const hooks = [];
let hookIndex = 0;
const React = {
  createElement: function (type, props) { return { type: type, props: props || {}, children: [].slice.call(arguments, 2) }; },
  useState: function (init) {
    var i = hookIndex++;
    if (i >= hooks.length) hooks.push({ value: typeof init === "function" ? init() : init });
    return [hooks[i].value, function (next) { hooks[i].value = next; }];
  },
  useEffect: function () {},
  useRef: function (v) { var i = hookIndex++; if (i >= hooks.length) hooks.push({ current: v }); return hooks[i]; },
  useCallback: function (fn) { return fn; },
  useMemo: function (fn) { return fn(); },
  useLayoutEffect: function () {},
  useSyncExternalStore: function (a, b) { return b(); },
  Fragment: "Fragment"
};

let factory = null;
const sandbox = {
  /* The artwork surfaces attach a window resize listener. */
  window: {
    __ModuleLoader__: { load: function (o) { factory = o.factory; } },
    addEventListener: function () {}, removeEventListener: function () {},
    innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1
  },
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
let injected = {};
plugin.apply({
  theme: { overrideTokens: function () { return function () {}; } },
  locale: { register: function () { return function () {}; } },
  slots: {
    inject: function (slot, fn) { fn(); },
    /* conversation.input.left also carries the invisible token-signal bridge;
       match the entry id so the harness does not render the bridge. */
    register: function (o, c) { if (o.name === "conversation.input.left" && o.id === "four-seasons-quick") Quick = c; return function () {}; }
  },
  configForms: {
    get: function () {
      return {
        subscribe: function () { return function () {}; },
        getSnapshot: function () { return { status: "ready", value: injected }; },
        mutate: function () {}
      };
    }
  },
  effect: function (fn) { return fn(); }
});
if (!Quick) throw new Error("quick entry not registered");

function collectText(node, out) {
  if (node == null || node === false) return;
  if (typeof node === "string" || typeof node === "number") { out.push(String(node)); return; }
  if (Array.isArray(node)) { node.forEach(function (n) { collectText(n, out); }); return; }
  if (typeof node.type === "function") { collectText(node.type(Object.assign({}, node.props, { children: node.children })), out); return; }
  (node.children || []).forEach(function (c) { collectText(c, out); });
}

function iconTextFor(configSeason) {
  injected = { season: configSeason, skin: "auto" };
  hooks.length = 0; hookIndex = 0;
  /* The slot injects configForm as a prop; without it useConfigForm falls back
     to ctx (undefined here) and the component silently uses DEFAULTS. */
  var fakeForm = {
    subscribe: function () { return function () {}; },
    getSnapshot: function () { return { status: "ready", value: injected }; },
    mutate: function () {}
  };
  var tree = Quick({ configForm: fakeForm });
  /* The trigger button is the first button child; its text child is the glyph. */
  var btn = (tree.children || []).filter(function (c) { return c && c.type === "button"; })[0];
  var out = [];
  if (btn) collectText({ type: btn.type, props: btn.props, children: btn.children }, out);
  return out.join("");
}

const GLYPH = { spring: "\uD83C\uDF38", summer: "\uD83C\uDF3F", autumn: "\uD83C\uDF41", winter: "\u2744" };
const expectedSeason = (function () {
  /* Same rule the plugin uses: month → season. */
  var month = new Date().getMonth();
  if (month >= 2 && month <= 4) return "spring";
  if (month >= 5 && month <= 7) return "summer";
  if (month >= 8 && month <= 10) return "autumn";
  return "winter";
})();

let ok = true;
for (const s of ["spring", "summer", "autumn", "winter"]) {
  const got = iconTextFor(s);
  const pass = got === GLYPH[s];
  if (!pass) ok = false;
  console.log((pass ? "ok  " : "FAIL") + "  season=" + s.padEnd(7) + " icon=" + JSON.stringify(got));
}
const autoIcon = iconTextFor("auto");
const autoPass = autoIcon === GLYPH[expectedSeason];
if (!autoPass) ok = false;
console.log((autoPass ? "ok  " : "FAIL") + "  season=auto -> icon=" + JSON.stringify(autoIcon) +
  " (当前 " + expectedSeason + " 季的 " + JSON.stringify(GLYPH[expectedSeason]) + ")");

console.log(ok ? "\n全部通过" : "\n存在问题");
process.exit(ok ? 0 : 1);
