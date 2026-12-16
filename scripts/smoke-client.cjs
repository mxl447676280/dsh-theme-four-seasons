/* Headless smoke test: materialize the Lazy-CJS factory and run apply() against a fake ctx. */
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const code = fs.readFileSync(path.join(__dirname, "..", "lib", "client.js"), "utf8");

const registrations = [];
const injected = [];
const loaded = [];

const fakeReact = {
  createElement: (...a) => ({ type: a[0], props: a[1] || {}, children: a.slice(2) }),
  useSyncExternalStore: (sub, get) => get(),
  useCallback: (fn) => fn,
  useRef: (v) => ({ current: v }),
  useEffect: () => {},
  useLayoutEffect: () => {},
  useMemo: (fn) => fn(),
  useState: (v) => [v, () => {}],
  Fragment: "Fragment"
};
const sandbox = {
  window: {},
  document: { createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }), body: { appendChild() {} }, head: { append() {} }, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
  console,
  setTimeout, clearTimeout, setInterval, clearInterval,
  requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
  navigator: { userAgent: "node" },
  devicePixelRatio: 1,
  MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {}; },
  IntersectionObserver: function () { this.observe = () => {}; this.disconnect = () => {}; },
  performance: { now: () => 0 },
  OffscreenCanvas: function () {}
};
sandbox.globalThis = sandbox;
sandbox.window.__ModuleLoader__ = { load(opts) { loaded.push(opts); } };

vm.createContext(sandbox);
try {
  vm.runInContext(code, sandbox, { filename: "lib/client.js" });
} catch (error) {
  console.log("RUNTIME ERROR AT SCRIPT EXECUTION: " + error.message);
  process.exit(1);
}

const entry = loaded[0];
console.log("registered ids: " + loaded.map((x) => x.id).join(", "));
if (!entry) { console.log("FAIL: __ModuleLoader__.load was never called"); process.exit(1); }

const requireStub = (name) => {
  if (name === "react") return fakeReact;
  if (name === "react-dom") return { createPortal: (el) => el };
  throw new Error("unexpected require: " + name);
};

let modExports;
try {
  modExports = entry.factory(requireStub);
} catch (error) {
  console.log("RUNTIME ERROR IN FACTORY: " + error.message);
  console.log(error.stack.split("\n").slice(0, 6).join("\n"));
  process.exit(1);
}

console.log("exports keys: " + Object.keys(modExports).join(", "));
console.log("name: " + modExports.name + "  inject: " + JSON.stringify(modExports.inject));

const ctx = {
  effect(fn, label) { fn(); return () => {}; },
  locale: { register(ns, dict) { registrations.push(["locale", ns]); return () => {}; } },
  configForms: { get: (id) => ({ __id: id, getSnapshot: () => ({ status: "ready", value: {} }), subscribe: () => () => {}, mutate: () => Promise.resolve(true) }) },
  slots: {
    inject(name, cb) { injected.push(name); cb(); return () => {}; },
    register(decl, component) { registrations.push([decl.name, decl.id || decl.key, typeof component]); return () => {}; }
  }
};

try {
  modExports.apply(ctx);
} catch (error) {
  console.log("RUNTIME ERROR IN apply(): " + error.message);
  console.log(error.stack.split("\n").slice(0, 6).join("\n"));
  process.exit(1);
}

console.log("injected slots: " + injected.join(", "));
console.log("registrations: " + JSON.stringify(registrations));