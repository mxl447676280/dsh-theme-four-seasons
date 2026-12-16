/* Verify per-season canvas strength: each season's slider must drive the token
   layer on its own, fall back to the global value at 0, and not disturb the
   other seasons. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
const bundle = fs.readFileSync(path.join(ROOT, "lib", "client.js"), "utf8");
const engineFile = fs.readFileSync(path.join(ROOT, "lib", "seasons-engine.js"), "utf8");

/* ---- resolver unit checks ---- */
const a = engineFile.indexOf("function skinStrengthFor");
const b = engineFile.indexOf("\n}", a) + 2;
function grab(startMark) {
  const s = engineFile.indexOf(startMark);
  return engineFile.slice(s, engineFile.indexOf("\n}", s) + 2);
}
const helpers = grab("function clamp(") + "\n" + grab("function num(") + "\n" + engineFile.slice(a, b);
const em = {};
new Function("m", helpers + "\nm.skinStrengthFor = skinStrengthFor;")(em);
const { skinStrengthFor } = em;

console.log("== 浓度解析 ==");
let ok = true;
const cases = [
  { name: "全局 100，冬季无覆盖", cfg: { skinOpacity: 100, winterSkinOpacity: 0 }, season: "winter", want: 100 },
  { name: "全局 100，冬季覆盖 40", cfg: { skinOpacity: 100, winterSkinOpacity: 40 }, season: "winter", want: 40 },
  { name: "全局 70，春季无覆盖", cfg: { skinOpacity: 70, springSkinOpacity: 0 }, season: "spring", want: 70 },
  { name: "全局 70，春季覆盖 90", cfg: { skinOpacity: 70, springSkinOpacity: 90 }, season: "spring", want: 90 },
  { name: "秋季覆盖 0（跟随全局）", cfg: { skinOpacity: 55, autumnSkinOpacity: 0 }, season: "autumn", want: 55 }
];
for (const c of cases) {
  const got = skinStrengthFor(c.season, c.cfg);
  const pass = got === c.want;
  if (!pass) ok = false;
  console.log((pass ? "ok  " : "FAIL") + "  " + c.name.padEnd(24) + "→ " + got + " (期望 " + c.want + ")");
}

/* ---- driver: each season independent ---- */
console.log("\n== 图层按季独立 ==");
const layers = [];
const fakeTheme = {
  overrideTokens(source, tokens) {
    layers.push(tokens["--dsw-alias-bg-base"]);
    return () => {};
  }
};

let factory = null;
const sandbox = {
  window: { __ModuleLoader__: { load(o) { factory = o.factory; } } },
  document: {
    createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }),
    head: { appendChild() {}, append() {} },
    body: { appendChild() {}, hasAttribute: () => false },
    getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {}
  },
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  requestAnimationFrame: () => 0, cancelAnimationFrame() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
  navigator: { userAgent: "node" }, devicePixelRatio: 1,
  MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {}; },
  IntersectionObserver: function () { this.observe = () => {}; this.disconnect = () => {}; },
  performance: { now: () => 0 }, OffscreenCanvas: function () {}
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(bundle, sandbox);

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
plugin.apply({
  theme: fakeTheme,
  locale: { register: () => () => {} },
  slots: { inject: (slot, fn) => disposers.push(fn()), register: () => () => {} },
  configForms: { get: () => null },
  effect: (fn) => { const d = fn(); if (typeof d === "function") disposers.push(d); }
});

const store = sandbox.window.__dshFourSeasonsStore;
const before = layers.length;
store.publish({ season: "winter", skin: "auto", skinOpacity: 100, winterSkinOpacity: 30 });
const afterWinter = layers.length;
console.log("冬季设 30% 后重注册:", afterWinter > before ? "是" : "否");

store.publish({ season: "summer", skin: "auto", skinOpacity: 100, summerSkinOpacity: 100 });
const afterSummer = layers.length;
console.log("切夏季（自身 100%）重注册:", afterSummer > afterWinter ? "是" : "否");

if (!(afterWinter > before && afterSummer > afterWinter)) ok = false;
const last = layers[layers.length - 1];
console.log("最后底色 light:", last && last.light, "dark:", last && last.dark);

console.log(ok ? "\n全部通过" : "\n存在问题");
process.exit(ok ? 0 : 1);
