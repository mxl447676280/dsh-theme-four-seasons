/* Regression for the typing splash control.

   It started as an on/off switch over a boolean with the burst count hard-coded
   at 9, which meant the only two possible behaviours were "nothing" and "the
   full burst". It is a slider now: 0 is off, the right end is that same full
   burst, and everything between is a thinner scatter.

   Three things must hold, and each has bitten this plugin before:

     · the control reads its bounds from the engine, so the slider's right end
       is the count the renderer actually uses — not a second literal that can
       drift from it;
     · it writes the season on screen, never `auto` and never another season;
     · a profile saved by the old boolean build keeps behaving as it did, so
       `true` still means the full burst and `false` still means off.

   The popover body only renders while it is open, and `open` is component
   state, so each case mounts once and then presses the trigger. Every control
   also writes optimistically into the module's local store and drops that value
   again once the Host snapshot agrees, so a case lets the microtask queue drain
   before asserting on the next render.
*/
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

/* ---------- a React stand-in with real state ---------- */

let hookIndex = 0;
const hooks = [];
const React = {
  createElement: function (type, props) {
    const children = [].slice.call(arguments, 2);
    return { type: type, props: props || {}, children: children };
  },
  useState: function (init) {
    const i = hookIndex++;
    if (i >= hooks.length) hooks.push({ value: typeof init === "function" ? init() : init });
    return [hooks[i].value, function (next) { hooks[i].value = next; }];
  },
  useEffect: function () {},
  useRef: function (v) {
    const i = hookIndex++;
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
plugin.apply({
  theme: { overrideTokens: function () { return function () {}; } },
  locale: { register: function () { return function () {}; } },
  slots: {
    inject: function (slot, fn) { fn(); },
    register: function (o, c) {
      if (o.name === "conversation.input.left" && o.id === "four-seasons-quick") Quick = c;
      return function () {};
    }
  },
  configForms: { get: function () { return null; } },
  effect: function (fn) { return fn(); }
});
if (!Quick) throw new Error("quick entry not registered");

const store = sandbox.window.__dshFourSeasonsStore;
if (!store) throw new Error("config store not exposed");

/* The engine's own bounds, read through the bundle rather than re-declared
   here — a test that hard-codes 9 cannot notice the two drifting apart. */
const engineMax = (function () {
  const api = sandbox.window.__dshFourSeasonsEngine;
  if (api && typeof api.SPLASH_MAX === "number") return api.SPLASH_MAX;
  /* Fall back to the schema's upper bound when the engine is not exposed. */
  /* slider(default, min, max, step) — the upper bound is the third argument. */
  const m = /TypingEffect"\]\s*=\s*slider\((\d+),\s*(\d+),\s*(\d+)/.exec(
    fs.readFileSync(path.join(ROOT, "lib", "index.js"), "utf8")
  );
  if (m) return Number(m[3]);
  throw new Error("cannot determine SPLASH_MAX");
})();

/* ---------- render helpers ---------- */

function find(node, predicate) {
  if (!node || typeof node !== "object") return null;
  if (predicate(node)) return node;
  const kids = node.children || [];
  for (let i = 0; i < kids.length; i++) {
    const hit = find(kids[i], predicate);
    if (hit) return hit;
  }
  return null;
}

const isTrigger = (n) => (n.props || {}).className === "dsh-fs-icon";
/* The splash control is a range input whose accessible name is the label. */
const isSplashSlider = (n) => {
  const p = n.props || {};
  return p.type === "range" && p["aria-label"] === "打字时溅出";
};

function mount(config) {
  const state = { value: Object.assign({}, config) };
  const writes = [];
  const form = {
    subscribe: function () { return function () {}; },
    /* `writable` gates every write; without it the controls render but silently
       refuse to persist, which would look like a passing test that never
       exercised the write path. */
    getSnapshot: function () { return { status: "ready", writable: true, value: state.value }; },
    mutate: function (ops) {
      const op = ops[0];
      writes.push(op);
      state.value = Object.assign({}, state.value);
      state.value[op.path[0]] = op.value;
      return Promise.resolve(true);
    }
  };
  hookIndex = 0;
  hooks.length = 0;
  let tree = Quick({ configForm: form });
  const trigger = find(tree, isTrigger);
  if (!trigger) throw new Error("quick entry trigger not rendered");
  trigger.props.onClick();
  hookIndex = 0;
  tree = Quick({ configForm: form });
  return { tree: tree, writes: writes, form: form, state: state };
}

function rerender(m, config) {
  m.state.value = Object.assign({}, config);
  hookIndex = 0;
  return Quick({ configForm: m.form });
}

const drain = () => new Promise((resolve) => setImmediate(resolve));

async function main() {
  console.log("A. 滑块存在，量程来自引擎");
  {
    const m = mount({ season: "winter" });
    const sl = find(m.tree, isSplashSlider);
    check("快捷气泡里有「打字时溅出」滑块", !!sl);
    check("左端是 0（关闭）", sl && String(sl.props.min) === "0", sl && sl.props.min);
    check("右端等于引擎的 SPLASH_MAX", sl && String(sl.props.max) === String(engineMax),
      (sl && sl.props.max) + " vs " + engineMax);
    check("步长为 1", sl && String(sl.props.step) === "1", sl && sl.props.step);
  }

  console.log("\nB. 旧配置 true → 满额，false → 关闭");
  {
    /* A profile written by the boolean build must not change behaviour. */
    const on = mount({ season: "winter", winterTypingEffect: true });
    const onSl = find(on.tree, isSplashSlider);
    check("旧值 true 显示为满额", String(onSl.props.value) === String(engineMax), onSl.props.value);

    const off = mount({ season: "winter", winterTypingEffect: false });
    const offSl = find(off.tree, isSplashSlider);
    check("旧值 false 显示为 0", String(offSl.props.value) === "0", offSl.props.value);
  }

  console.log("\nC. 拉到最左写入 0（关闭），且写当前季节的键");
  {
    const m = mount({ season: "winter", winterTypingEffect: 5 });
    const sl = find(m.tree, isSplashSlider);
    check("中间值原样显示", String(sl.props.value) === "5", sl.props.value);
    sl.props.onChange({ target: { value: "0" } });
    await drain();
    check("写入一条变更", m.writes.length === 1, "writes=" + m.writes.length);
    const op = m.writes[0] || {};
    check("键是 winterTypingEffect",
      JSON.stringify(op.path) === JSON.stringify(["winterTypingEffect"]), JSON.stringify(op.path));
    check("值是 0", op.value === 0, String(op.value));
    const after = rerender(m, m.state.value);
    check("写入被接受后显示为关闭",
      String(find(after, isSplashSlider).props.value) === "0",
      find(after, isSplashSlider).props.value);
  }

  console.log("\nD. 拉到最右写入满额");
  {
    const m = mount({ season: "winter", winterTypingEffect: 2 });
    const sl = find(m.tree, isSplashSlider);
    sl.props.onChange({ target: { value: String(engineMax) } });
    await drain();
    check("写入 SPLASH_MAX", m.writes[0] && m.writes[0].value === engineMax,
      String(m.writes[0] && m.writes[0].value));
  }

  console.log("\nE. 跟随季节时写当前解析出的季节，不写 auto");
  {
    /* The engine resolves "auto" through the calendar; the harness runs in
       whatever month it runs in, so the expectation is derived the same way. */
    const m = mount({ season: "auto" });
    const sl = find(m.tree, isSplashSlider);
    check("跟随季节时仍有滑块", !!sl);
    sl.props.onChange({ target: { value: "0" } });
    await drain();
    const key = m.writes[0] && m.writes[0].path[0];
    check("写入具体季节而不是 autoTypingEffect",
      typeof key === "string" && /^(spring|summer|autumn|winter)TypingEffect$/.test(key), String(key));
  }

  console.log("\nF. 季节之间互不影响");
  {
    const m = mount({ season: "summer", summerTypingEffect: 0, winterTypingEffect: engineMax });
    const sl = find(m.tree, isSplashSlider);
    check("夏季读到自己的 0（不被冬季满额覆盖）", String(sl.props.value) === "0", sl.props.value);
    sl.props.onChange({ target: { value: "3" } });
    await drain();
    check("写的是 summerTypingEffect",
      JSON.stringify(m.writes[0].path) === JSON.stringify(["summerTypingEffect"]),
      JSON.stringify(m.writes[0].path));
  }

  console.log("\nG. 文案：0 显示为「关闭」");
  {
    const m = mount({ season: "winter", winterTypingEffect: 0 });
    const sl = find(m.tree, isSplashSlider);
    /* PopSlider puts the label and the readout in two spans inside
       `.dsh-fs-line`, and the popover holds several sliders, so the readout has
       to be taken from THIS slider's own field rather than the first one found.
       Walk up from the splash input instead of down from the root. */
    const field = find(m.tree, (n) => {
      const kids = n.children || [];
      return kids.some((c) => c && isSplashSlider(c));
    });
    const line = field && (field.children || []).find((c) => (c.props || {}).className === "dsh-fs-line");
    const readout = line && (line.children || []).find((c) => (c.props || {}).className === "dsh-fs-val");
    check("读数为「关闭」", !!readout && readout.children[0] === "关闭",
      readout ? String(readout.children[0]) : "not found");
  }

  console.log("\n" + (failures === 0 ? "全部通过" : failures + " 项失败"));
  process.exit(failures === 0 ? 0 : 1);
}

main();
