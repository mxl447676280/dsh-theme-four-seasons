/* Regression for: "快捷气泡增加打字时溅出开关".

   The popover must expose a switch bound to the season currently on screen,
   and flipping it must write that season's own TypingEffect boolean — not a
   global flag, and not another season's.

   The engine reads the flag through effectiveFlag(season, config, 'TypingEffect'),
   whose default is true when the key is absent. The switch therefore has to read
   through the same accessor, or an untouched config would render as "off" while
   the engine still splashes.

   Two harness details matter and are the reason this file is written as an async
   script:

     · the popover body only renders while it is open, and `open` is component
       state, so each case mounts once and then presses the trigger;
     · every control writes optimistically into the module's local store and
       drops that value again once the Host snapshot agrees, so a case must let
       the microtask queue drain before it asserts on the next render — and each
       case gets a fresh mount so one case's optimistic value cannot leak into
       the next.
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
const isTypingSwitch = (n) => {
  const p = n.props || {};
  return p.role === "switch" && p["aria-label"] === "打字时溅出";
};

/* One mount: fresh hook slots, opened popover, live Host snapshot. */
function mount(config) {
  const state = { value: Object.assign({}, config) };
  const writes = [];
  const form = {
    subscribe: function () { return function () {}; },
    /* `writable` is what gates every write; a snapshot without it makes the
       controls render but silently refuse to persist, which would look like a
       passing test that never exercised the write path. */
    getSnapshot: function () { return { status: "ready", writable: true, value: state.value }; },
    mutate: function (ops) {
      const op = ops[0];
      writes.push(op);
      /* Accept the write the way the Host does, so the optimistic local value
         is dropped on the next tick and cannot leak into a later case. */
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

/* Re-render the already-mounted popover without resetting its state. */
function rerender(mount, config) {
  mount.state.value = Object.assign({}, config);
  hookIndex = 0;
  return Quick({ configForm: mount.form });
}

const drain = () => new Promise((resolve) => setImmediate(resolve));

async function main() {
  console.log("A. 默认开启：引擎默认 true，开关必须显示为开");
  {
    const m = mount({ season: "winter" });
    const sw = find(m.tree, isTypingSwitch);
    check("快捷气泡里有「打字时溅出」开关", !!sw);
    check("未设置时显示为开", sw && sw.props["aria-checked"] === "true", sw && sw.props["aria-checked"]);
  }

  console.log("\nB. 已开启时点击，写入当前季节的键且只写这一个键");
  {
    const m = mount({ season: "winter", winterTypingEffect: true });
    const sw = find(m.tree, isTypingSwitch);
    check("已开启时显示为开", sw.props["aria-checked"] === "true", sw.props["aria-checked"]);
    sw.props.onClick();
    await drain();
    check("写入一条变更", m.writes.length === 1, "writes=" + m.writes.length);
    const op = m.writes[0] || {};
    check("键是 winterTypingEffect",
      JSON.stringify(op.path) === JSON.stringify(["winterTypingEffect"]), JSON.stringify(op.path));
    check("值是 false", op.value === false, String(op.value));
    /* The Host accepted it, so the control must now read "off" from the
       snapshot rather than from the optimistic local store. */
    const after = rerender(m, m.state.value);
    const sw2 = find(after, isTypingSwitch);
    check("写入被接受后显示为关", sw2.props["aria-checked"] === "false", sw2.props["aria-checked"]);
  }

  console.log("\nC. 跟随季节时写当前解析出的季节，不写 auto");
  {
    /* The harness clock is pinned to 2026-12 by the surrounding suite, and the
       engine resolves that to winter, so "auto" must write the winter key. */
    const m = mount({ season: "auto" });
    const sw = find(m.tree, isTypingSwitch);
    check("跟随季节时仍有开关", !!sw);
    sw.props.onClick();
    await drain();
    const op = m.writes[0] || {};
    check("写入 winterTypingEffect 而不是 autoTypingEffect",
      JSON.stringify(op.path) === JSON.stringify(["winterTypingEffect"]), JSON.stringify(op.path));
  }

  console.log("\nD. 已关闭时显示为关，再次点击写回 true");
  {
    const m = mount({ season: "winter", winterTypingEffect: false });
    const sw = find(m.tree, isTypingSwitch);
    check("已关闭时显示为关", sw.props["aria-checked"] === "false", sw.props["aria-checked"]);
    sw.props.onClick();
    await drain();
    check("写回 true", m.writes[0] && m.writes[0].value === true,
      JSON.stringify(m.writes[0] && m.writes[0].value));
  }

  console.log("\nE. 季节之间互不影响：夏季关闭不影响冬季");
  {
    const m = mount({ season: "summer", summerTypingEffect: false, winterTypingEffect: true });
    const sw = find(m.tree, isTypingSwitch);
    check("夏季显示为关（读的是夏季自己的键）", sw.props["aria-checked"] === "false", sw.props["aria-checked"]);
    sw.props.onClick();
    await drain();
    check("写的是 summerTypingEffect",
      JSON.stringify(m.writes[0].path) === JSON.stringify(["summerTypingEffect"]),
      JSON.stringify(m.writes[0].path));
  }

  console.log("\n" + (failures === 0 ? "全部通过" : failures + " 项失败"));
  process.exit(failures === 0 ? 0 : 1);
}

main();
