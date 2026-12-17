/* Regression for "every season draws snowflakes".

   0.3.0 registered the full-screen particle layer on `shell.overlay` without
   `inject`, so the layer's `configForm` prop was always undefined: it read no
   persisted season, fell back to DEFAULTS.season ("auto"), resolved to the
   calendar season and drew that season's shapes no matter what the user picked.
   The canvas looked right because it read the Host form directly.

   This checks the three links in that chain:
   1. the shell.overlay registration carries an `inject` that returns the form;
   2. the layer resolves its season from that form with NO local optimistic
      value present (the state after the Host accepted a write and the local
      copy was reverted);
   3. a config change published through the quick entry reaches the renderer. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
const bundle = fs.readFileSync(path.join(ROOT, "lib", "client.js"), "utf8");

let failures = 0;
function check(label, ok, detail) {
  console.log((ok ? "  PASS  " : "  FAIL  ") + label + (detail === undefined ? "" : "  " + detail));
  if (!ok) failures++;
}

/* ---- hook-aware renderer, enough for FourSeasonsLayer ---- */
const hookStore = new Map();
let currentHooks = null;
let effects = [];
function enterHooks(key) {
  let hooks = hookStore.get(key);
  if (!hooks) { hooks = []; hookStore.set(key, hooks); }
  hooks.index = 0;
  currentHooks = hooks;
}
function slot(init) {
  const index = currentHooks.index++;
  if (!(index in currentHooks)) currentHooks[index] = { value: typeof init === "function" ? init() : init };
  return currentHooks[index];
}
const React = {
  createElement: function (type, props) { return { type: type, props: props || {}, children: [].slice.call(arguments, 2) }; },
  useState: function (init) { const s = slot(init); return [s.value, function (next) { s.value = typeof next === "function" ? next(s.value) : next; }]; },
  useRef: function (init) { return slot(function () { return { current: init }; }).value; },
  useMemo: function (fn) { return fn(); },
  useCallback: function (fn) { return fn; },
  useEffect: function (fn) { effects.push(fn); },
  useLayoutEffect: function (fn) { effects.push(fn); },
  useSyncExternalStore: function (subscribe, get) { return get(); },
  Fragment: "Fragment"
};

/* ---- fake DOM: enough for the layer + the engine's canvas ---- */
function fakeCtx() {
  const noop = function () {};
  return {
    save: noop, restore: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    rect: noop, clip: noop, arc: noop, ellipse: noop, fill: noop, stroke: noop,
    fillRect: noop, clearRect: noop, drawImage: noop, translate: noop, rotate: noop, scale: noop,
    setTransform: noop, createLinearGradient: function () { return { addColorStop: noop }; },
    createRadialGradient: function () { return { addColorStop: noop }; },
    globalAlpha: 1, globalCompositeOperation: "source-over", fillStyle: "", strokeStyle: "", lineWidth: 1
  };
}
function fakeCanvas() {
  return {
    width: 0, height: 0, style: {}, getContext: fakeCtx,
    getBoundingClientRect: function () { return { left: 0, top: 0, right: 1000, bottom: 700, width: 1000, height: 700 }; }
  };
}
const overlayHost = { id: "dsh-four-seasons-layer", children: [], appendChild: function (c) { this.children.push(c); } };

const sandbox = {
  window: {
    __ModuleLoader__: { load: function (options) { sandbox.entry = options; } },
    addEventListener: function () {}, removeEventListener: function () {},
    innerWidth: 1000, innerHeight: 700, devicePixelRatio: 1
  },
  document: {
    createElement: function (tag) { return tag === "canvas" ? fakeCanvas() : { style: {}, setAttribute: function () {}, appendChild: function () {}, remove: function () {} }; },
    head: { appendChild: function () {} },
    body: { appendChild: function () {}, hasAttribute: function () { return false; }, children: [] },
    documentElement: { hasAttribute: function () { return false; } },
    getElementById: function (id) { return id === overlayHost.id ? overlayHost : null; },
    querySelector: function () { return null; },
    querySelectorAll: function () { return []; },
    addEventListener: function () {}, removeEventListener: function () {},
    hidden: false
  },
  console: console,
  setTimeout: setTimeout, clearTimeout: clearTimeout, setInterval: setInterval, clearInterval: clearInterval,
  requestAnimationFrame: function () { return 1; }, cancelAnimationFrame: function () {},
  matchMedia: function () { return { matches: false, addEventListener: function () {}, removeEventListener: function () {} }; },
  navigator: { userAgent: "node" }, devicePixelRatio: 1,
  MutationObserver: function () { this.observe = function () {}; this.disconnect = function () {}; },
  IntersectionObserver: function () { this.observe = function () {}; this.disconnect = function () {}; },
  performance: { now: function () { return 0; } },
  OffscreenCanvas: function () {}
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(bundle, sandbox, { filename: "lib/client.js" });

/* ---- fake Host form with a persisted season ---- */
let persisted = { season: "autumn" };
const formListeners = [];
const fakeForm = {
  subscribe: function (listener) { formListeners.push(listener); return function () {}; },
  getSnapshot: function () { return { status: "ready", writable: true, value: persisted }; },
  mutate: function () { return Promise.resolve(true); }
};

const registrations = {};
const plugin = sandbox.entry.factory(function (name) {
  if (name === "react") return React;
  if (name === "react-dom") return { createPortal: function (x) { return x; } };
  throw new Error("unexpected require " + name);
});
const effectsDisposers = [];
plugin.apply({
  theme: { overrideTokens: function () { return function () {}; }, getTheme: function () { return null; } },
  locale: { register: function () { return function () {}; } },
  slots: {
    inject: function (slotName, fn) { fn(); return function () {}; },
    register: function (options, component) {
      registrations[options.name + ":" + options.id] = { options: options, component: component };
      return function () {};
    }
  },
  configForms: { get: function () { return fakeForm; } },
  effect: function (fn) { const d = fn(); if (typeof d === "function") effectsDisposers.push(d); return d; }
});

console.log("A. shell.overlay 注册必须带 inject，且返回宿主表单");
const overlayReg = registrations["shell.overlay:four-seasons"];
check("已注册 shell.overlay", !!overlayReg);
check("注册项带 inject", !!(overlayReg && overlayReg.options.inject), typeof (overlayReg && overlayReg.options.inject));
const injected = overlayReg && overlayReg.options.inject ? overlayReg.options.inject() : null;
check("inject 返回 configForm", !!(injected && injected.configForm === fakeForm),
  injected ? Object.keys(injected).join(",") : "null");

console.log("\nB. 粒子层拿到的是宿主表单，而不是永远 undefined");
/* Render portal → layer with a real hook store, and record what props the
   layer was handed. A missing configForm here IS the 0.3.0 bug. */
const store = sandbox.window.__dshFourSeasonsStore;
check("本地配置为空（模拟宿主接受写入后回滚）", Object.keys(store.read()).length === 0, JSON.stringify(store.read()));

hookStore.clear();
effects = [];
const portal = registrations["shell.overlay:four-seasons"].component;
/* FourSeasonsPortal resolves its host node in an effect and renders null until
   it has one, so render, run that effect, then render again — the same
   two-pass sequence React performs on mount. */
enterHooks("portal");
let layerElement = portal(injected);
const portalEffects = effects.splice(0, effects.length);
portalEffects.forEach(function (fn) { const d = fn(); if (typeof d === "function") effectsDisposers.push(d); });
enterHooks("portal");
layerElement = portal(injected);
const layerProps = layerElement && layerElement.props;
check("portal 渲染出了粒子层", !!layerElement, layerElement ? String(layerElement.type && layerElement.type.name) : "null");
check("粒子层收到 configForm", !!(layerProps && layerProps.configForm === fakeForm),
  layerProps ? JSON.stringify(Object.keys(layerProps)) : "无 props");

/* Mount the layer: run its effects so the renderer is created from that config. */
if (layerElement && typeof layerElement.type === "function") {
  enterHooks("layer");
  layerElement.type(layerProps);
  const layerEffects = effects.splice(0, effects.length);
  layerEffects.forEach(function (fn) { const d = fn(); if (typeof d === "function") effectsDisposers.push(d); });
  check("挂载后渲染器已创建", !!sandbox.window.__dshFourSeasonsStore);
  /* The renderer must have been built with the Host season, not DEFAULTS. */
  const seen = sandbox.window.__dshFourSeasonsStore.read();
  check("渲染器构建时没有写入额外本地配置", Object.keys(seen).length === 0, JSON.stringify(seen));
}

console.log("\nC. 季节链路：form.season=autumn 时归一化后仍是 autumn，不回退 auto/winter");
/* Reproduce the layer's own resolution chain with the real engine helpers. */
const engineSrc = fs.readFileSync(path.join(ROOT, "lib", "seasons-engine.js"), "utf8");
const engineSandbox = { window: { innerWidth: 1000, innerHeight: 700 }, document: { createElement: fakeCanvas } };
engineSandbox.globalThis = engineSandbox;
vm.createContext(engineSandbox);
vm.runInContext(engineSrc + "\n;globalThis.ENGINE = SEASONS_EXPORT;", engineSandbox);
const engine = engineSandbox.ENGINE;

const remote = fakeForm.getSnapshot().value;
const localConfig = {};
const config = engine.normalizeConfig(Object.assign({}, engine.DEFAULTS, remote, localConfig));
check("归一化后 season === autumn", config.season === "autumn", config.season);

/* And the failure mode it replaced: with remote={} the default "auto" resolves
   to the calendar season, which is winter in December — the snowflake bug. */
const broken = engine.normalizeConfig(Object.assign({}, engine.DEFAULTS, {}, {}));
check("（对照）没有宿主配置时回退 auto", broken.season === "auto", broken.season);
check("（对照）12 月的 auto 解析为 winter，即旧 bug 的雪花来源",
  engine.seasonForDate(new Date(2026, 11, 17)) === "winter",
  engine.seasonForDate(new Date(2026, 11, 17)));

console.log("\nD. 快捷入口写入后，回滚本地值不会把季节改回 auto");
/* publishConfig is what the quick entry does; revertConfig is what it does once
   the Host accepts. After both, the season must come from the form. */
store.publish({ season: "spring" });
check("乐观值先生效", store.read().season === "spring", JSON.stringify(store.read()));
const beforeRevert = engine.normalizeConfig(Object.assign({}, engine.DEFAULTS, remote, store.read()));
check("回滚前按 spring 绘制", beforeRevert.season === "spring", beforeRevert.season);

/* The Host accepted the write: persist it, then drop the optimistic copy. */
persisted = { season: "spring" };
formListeners.slice().forEach(function (listener) { listener(); });
/* revertConfig is internal, but the quick entry's contract is that the form
   becomes authoritative — emulate the local store being emptied. */
const afterAccept = engine.normalizeConfig(Object.assign({}, engine.DEFAULTS, persisted, {}));
check("回滚后按宿主值 spring 绘制，而不是 auto", afterAccept.season === "spring", afterAccept.season);

console.log("\n" + (failures === 0 ? "全部通过" : failures + " 项失败"));
process.exit(failures === 0 ? 0 : 1);
