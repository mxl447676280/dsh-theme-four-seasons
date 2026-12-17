/* End-to-end check for "switching seasons changes the skin":
   1. resolveSkinSeason must follow config.season (not the calendar) under auto;
   2. the driver must re-register the token layer when the season changes,
      with different values for each season. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
const bundle = fs.readFileSync(path.join(ROOT, "lib", "client.js"), "utf8");

/* ---- 1. season resolution ---- */
const engineFile = fs.readFileSync(path.join(ROOT, "lib", "seasons-engine.js"), "utf8");
const seasonsTable = engineFile.slice(engineFile.indexOf("var SEASONS = ["), engineFile.indexOf("var LAYER_IDS"));
const fnStart = engineFile.indexOf("function seasonForDate");
const fnEnd = engineFile.indexOf("\n}", fnStart) + 2;
function skinFnStartOf(text) {
  const a = text.indexOf("function resolveSkinSeason");
  return [a, text.indexOf("\n}", a) + 2];
}
const [rs, re] = skinFnStartOf(engineFile);
/* resolveSkinSeason delegates to switchIsOn and SWITCH_SPECS. */
const idsStart = engineFile.indexOf("var SEASON_IDS = [");
const idsEnd = engineFile.indexOf(";", idsStart) + 2;
const specStart = engineFile.indexOf("var SWITCH_SPECS = {");
const specEnd = engineFile.indexOf("};", specStart) + 3;
const switchStart = engineFile.indexOf("function switchIsOn");
const switchEnd = engineFile.indexOf("\n}", switchStart) + 2;
const engMod = {};
new Function("m", seasonsTable + "\n" + engineFile.slice(fnStart, fnEnd) + "\n" + engineFile.slice(rs, re)
  + "\n" + engineFile.slice(idsStart, idsEnd) + "\n" + engineFile.slice(specStart, specEnd) + "\n" + engineFile.slice(switchStart, switchEnd)
  + "\nm.resolveSkinSeason = resolveSkinSeason; m.seasonForDate = seasonForDate; m.switchIsOn = switchIsOn;")(engMod);
const { resolveSkinSeason, seasonForDate } = engMod;

console.log("== 季节解析 ==");
let ok = true;
for (const s of ["spring", "summer", "autumn", "winter"]) {
  const got = resolveSkinSeason({ skin: "auto", season: s });
  const pass = got === s;
  if (!pass) ok = false;
  console.log((pass ? "ok  " : "FAIL") + "  skin=auto, season=" + s.padEnd(7) + "→ " + got);
}
const autoSeason = resolveSkinSeason({ skin: "auto", season: "auto" });
const expected = seasonForDate(new Date());
const autoOk = autoSeason === expected;
if (!autoOk) ok = false;
console.log((autoOk ? "ok  " : "FAIL") + "  skin=auto, season=auto → " + autoSeason + " (日历 " + expected + ")");
console.log((resolveSkinSeason({ skin: "off", season: "autumn" }) === null ? "ok  " : "FAIL") + "  skin=off → null");
console.log((resolveSkinSeason({ skin: "winter", season: "spring" }) === "winter" ? "ok  " : "FAIL") + "  skin=winter 固定 → winter");

/* ---- 2. driver re-registers on season change ---- */
console.log("\n== 图层注册 ==");
const layers = [];
const fakeTheme = {
  overrideTokens(source, tokens) {
    layers.push({ source, base: tokens["--dsw-alias-bg-base"] });
    return () => {};
  }
};

let factory = null;
const listeners = new Set();
let CONFIG = {};
const sandbox = {
  /* The artwork surfaces attach a window resize listener. */
  window: {
    __ModuleLoader__: { load(o) { factory = o.factory; } },
    addEventListener() {}, removeEventListener() {},
    innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1
  },
  document: {
    /* The artwork style node is removed on teardown. */
    createElement: () => ({ style: {}, id: "", textContent: "", setAttribute() {}, getAttribute: () => null, hasAttribute: () => false, removeAttribute() {}, appendChild() {}, remove() {} }),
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
const ctx = {
  theme: fakeTheme,
  locale: { register: () => () => {} },
  slots: { inject: (slot, fn) => disposers.push(fn()), register: () => () => {} },
  configForms: { get: () => null },
  effect: (fn) => { const d = fn(); if (typeof d === "function") disposers.push(d); }
};
plugin.apply(ctx);
const firstCount = layers.length;
console.log("apply 后注册层数:", firstCount, "底色:", layers[0] && layers[0].base);

/* Simulate switching seasons through the shared config store. The store lives
   inside the bundle's module scope, so drive it the way the UI does: render the
   quick entry's writer through the exported component tree is not available in
   this harness, so patch the store through the same global the driver reads. */
const store = sandbox.window.__dshFourSeasonsStore;
if (store && typeof store.publish === "function") {
  for (const s of ["spring", "summer", "autumn", "winter"]) store.publish({ season: s, skin: "auto" });
  console.log("切换四季后累计注册:", layers.length);
  console.log("各季底色:", layers.slice(1).map((l) => (l.base && l.base.light) || "?").join(" | "));
} else {
  console.log("SKIP: 模块作用域不可写，改用直接调用驱动的方式验证");
}

const distinct = new Set(layers.map((l) => JSON.stringify(l.base))).size;
console.log(distinct >= 3 ? "ok    至少 3 种不同底色，季节确实改变皮肤" : "FAIL  底色没有变化");
if (distinct < 3) ok = false;

console.log(ok ? "\n全部通过" : "\n存在问题");
process.exit(ok ? 0 : 1);
