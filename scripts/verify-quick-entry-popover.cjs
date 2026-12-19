/* Regression for the new-session quick-entry popover.

   In a new session the composer sits in the middle of the hero instead of at
   the bottom of a conversation. The popover was absolutely anchored above the
   season button with its natural height (the season sliders, appearance row,
   switches and action add up to ~471px), which pushed its top past the window
   edge. The new-session card must therefore open to the RIGHT (vertically
   centred and clamped to the viewport) and never show a scrollbar; a docked
   conversation keeps opening upward.

   Asserts:
   1. hero -> right; docked -> above; an anchor near the top -> below;
   2. quickPopoverRightTop centres the card and clamps it inside a 12px margin;
   3. the rendered card carries data-placement=right, has no maxHeight /
      overflowY and uses the inline left/top that make it fit;
   4. the layout effect listens to resize and capture-phase scroll, and flips
      back to above/below when the Host phase is no longer hero;
   5. labels on the two switches are now 纯色背景 / 画布背景. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
let bundle = fs.readFileSync(path.join(ROOT, "lib", "client.js"), "utf8");

/* Expose the pure layout helper only in the test copy; the shipped bundle
   keeps its public shape. */
const EXPORT = "return { name: PACKAGE, inject: inject, apply: apply };";
if (!bundle.includes(EXPORT)) throw new Error("bundle export marker not found");
bundle = bundle.replace(EXPORT,
  "return { name: PACKAGE, inject: inject, apply: apply, __quickPopoverLayout: quickPopoverLayout, __quickPopoverRightTop: quickPopoverRightTop };");

/* ---- minimal hook-aware renderer (same pattern as verify-host-appearance) ---- */
const hookStore = new Map();
let currentHooks = null;
let layoutEffects = [];

function enterHooks(key) {
  var hooks = hookStore.get(key);
  if (!hooks) { hooks = []; hookStore.set(key, hooks); }
  hooks.index = 0;
  currentHooks = hooks;
}
function useSlot(init) {
  var index = currentHooks.index++;
  if (!(index in currentHooks)) {
    currentHooks[index] = { value: typeof init === "function" ? init() : init };
  }
  return currentHooks[index];
}

const React = {
  createElement: function (type, props) {
    return { type: type, props: props || {}, children: Array.prototype.slice.call(arguments, 2) };
  },
  useState: function (init) {
    var slot = useSlot(init);
    return [slot.value, function (next) { slot.value = typeof next === "function" ? next(slot.value) : next; }];
  },
  useRef: function (init) { return useSlot(function () { return { current: init }; }).value; },
  useSyncExternalStore: function (subscribe, getSnapshot) { return getSnapshot(); },
  useCallback: function (fn) { return fn; },
  useMemo: function (fn) { return fn(); },
  useEffect: function () { currentHooks.index++; },
  useLayoutEffect: function (fn, deps) {
    var slot = useSlot(null);
    layoutEffects.push({ slot: slot, fn: fn, deps: deps });
  },
  Fragment: "Fragment"
};

function renderNode(node, path, keyHint) {
  if (node === null || node === undefined || typeof node === "boolean") return null;
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) {
    return node.map(function (child, index) {
      return renderNode(child, path, child && child.props && child.props.key != null ? child.props.key : "#" + index);
    });
  }
  var element = node;
  if (typeof element.type === "function") {
    var name = element.type.name || "component";
    var key = path + "/" + name + ":" + (element.props && element.props.key != null ? element.props.key : keyHint || "");
    enterHooks(key);
    return renderNode(element.type(element.props), key, "");
  }
  if (element.type === React.Fragment) return renderNode(element.children, path, keyHint);
  var children = (element.children || []).map(function (child, index) {
    return renderNode(child, path + "/" + String(element.type) + "[" + index + "]", "");
  });
  return { type: element.type, props: element.props || {}, children: children };
}

function walk(node, visit) {
  if (node === null || node === undefined) return;
  if (Array.isArray(node)) { node.forEach(function (child) { walk(child, visit); }); return; }
  if (typeof node === "string") { visit(node); return; }
  visit(node);
  if (node.children) walk(node.children, visit);
}
function findOne(root, predicate) {
  var found = null;
  walk(root, function (node) { if (!found && predicate(node)) found = node; });
  if (!found) throw new Error("expected element not found");
  return found;
}
function textOf(node) {
  if (node === null || node === undefined) return "";
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (typeof node === "string") return node;
  return (node.children || []).map(textOf).join("");
}

/* ---- sandbox: only what apply/theme-driver and the component touch ---- */
var windowListeners = [];
const sandbox = {
  window: {
    __ModuleLoader__: { load: function (options) { sandbox.entry = options; } },
    addEventListener: function (name, fn, options) {
      windowListeners.push({ name: name, fn: fn, capture: options === true || !!(options && options.capture) });
    },
    removeEventListener: function (name, fn, options) {
      windowListeners = windowListeners.filter(function (l) {
        return !(l.name === name && l.fn === fn && l.capture === (options === true || !!(options && options.capture)));
      });
    },
    innerWidth: 1280, innerHeight: 820, devicePixelRatio: 1
  },
  document: {
    createElement: function () {
      var attrs = {};
      return {
        style: {}, id: "", textContent: "",
        setAttribute: function (name, value) { attrs[name] = String(value); },
        getAttribute: function (name) { return Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null; },
        hasAttribute: function (name) { return Object.prototype.hasOwnProperty.call(attrs, name); },
        removeAttribute: function (name) { delete attrs[name]; },
        appendChild: function () {}, remove: function () {}, contains: function () { return false; }
      };
    },
    head: { appendChild: function () {}, append: function () {} },
    body: {
      appendChild: function () {}, hasAttribute: function () { return false; },
      attributes: [], style: {}
    },
    documentElement: { hasAttribute: function () { return false; } },
    getElementById: function () { return null; }, querySelector: function () { return null; },
    querySelectorAll: function () { return []; }, addEventListener: function () {}, removeEventListener: function () {}
  },
  console: console, setTimeout: setTimeout, clearTimeout: clearTimeout,
  setInterval: setInterval, clearInterval: clearInterval,
  requestAnimationFrame: function () { return 0; }, cancelAnimationFrame: function () {},
  matchMedia: function () {
    return { matches: false, addEventListener: function () {}, removeEventListener: function () {}, addListener: function () {}, removeListener: function () {} };
  },
  navigator: { userAgent: "node" }, devicePixelRatio: 1,
  MutationObserver: function () { this.observe = function () {}; this.disconnect = function () {}; },
  IntersectionObserver: function () { this.observe = function () {}; this.disconnect = function () {}; },
  performance: { now: function () { return 0; } }, OffscreenCanvas: function () {}
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(bundle, sandbox, { filename: "lib/client.js" });

const plugin = sandbox.entry.factory(function (name) {
  if (name === "react") return React;
  if (name === "react-dom") return { createPortal: function (x) { return x; } };
  throw new Error("unexpected require " + name);
});

let Quick = null;
let Settings = null;
const fakeTheme = {
  getTheme: function () { return { preference: "system", active: { colorScheme: "light" } }; },
  setTheme: function () {},
  overrideTokens: function () { return function () {}; }
};
const fakeCtx = {
  theme: fakeTheme,
  locale: { register: function () { return function () {}; } },
  slots: {
    inject: function (slot, fn) { fn(); return function () {}; },
    register: function (options, component) {
      if (options.name === "conversation.input.left" && options.id === "four-seasons-quick") Quick = component;
      if (options.name === "settings.section") Settings = component;
      return function () {};
    }
  },
  configForms: { get: function () { return null; } },
  on: function () { return function () {}; },
  effect: function (fn) { return fn(); }
};
plugin.apply(fakeCtx);
if (!Quick || !Settings) throw new Error("quick entry / settings page not registered");
if (typeof plugin.__quickPopoverLayout !== "function") throw new Error("quickPopoverLayout not exposed in test copy");

/* ---- 1. pure geometry ---- */
let failures = 0;
function check(label, ok, detail) {
  console.log((ok ? "  PASS  " : "  FAIL  ") + label + (detail === undefined ? "" : "  " + detail));
  if (!ok) failures++;
}
const layout = plugin.__quickPopoverLayout;
const rightTop = plugin.__quickPopoverRightTop;
function makeRect(top, bottom) { return { top: top, bottom: bottom, left: 955, right: 982, width: 27, height: bottom - top }; }

const hero = layout(makeRect(481, 507), 820, true);
check("新会话：从右侧打开", hero.side === "right" && hero.top === null, JSON.stringify(hero));

const docked = layout(makeRect(741, 767), 820, false);
check("会话底部：仍向上开", docked.side === "above", JSON.stringify(docked));

const nearTop = layout(makeRect(80, 106), 820, false);
check("按钮贴近顶部：改为向下开", nearTop.side === "below", JSON.stringify(nearTop));

check("布局结果不再携带 maxHeight（没有滚动条方案）",
  !("maxHeight" in hero) && !("maxHeight" in docked) && !("maxHeight" in nearTop));

check("右侧卡片：垂直居中于锚点", rightTop(makeRect(481, 507), 820, 471) === 259,
  String(rightTop(makeRect(481, 507), 820, 471)));
check("右侧卡片：贴近底部的锚点被夹到 12px 边距内",
  rightTop(makeRect(760, 786), 820, 471) === 337, String(rightTop(makeRect(760, 786), 820, 471)));
check("右侧卡片：矮窗口被夹到 12px 边距内",
  rightTop(makeRect(400, 426), 500, 471) === 17, String(rightTop(makeRect(400, 426), 500, 471)));
check("右侧卡片：底边始终 <= 视口底 - 12",
  rightTop(makeRect(481, 507), 820, 471) + 471 <= 820 - 12
    && rightTop(makeRect(760, 786), 820, 471) + 471 <= 820 - 12,
  String(rightTop(makeRect(481, 507), 820, 471) + 471));

/* ---- 2. rendered card applies the geometry ---- */
function renderPass() {
  layoutEffects = [];
  return renderNode({ type: Quick, props: { configForm: null }, children: [] }, "", "quick");
}
function flushLayout() {
  var list = layoutEffects;
  layoutEffects = [];
  list.forEach(function (entry) { entry.fn(); });
}

let tree = renderPass();
const icon = findOne(tree, function (node) {
  return node.props && node.props.className === "dsh-fs-icon";
});
check("找到快捷入口按钮", !!icon);
icon.props.onClick();
tree = renderPass(); /* open: layout effect is now queued */

const root = findOne(tree, function (node) {
  return node.props && node.props.style && node.props.style.position === "relative" && node.props.style.display === "inline-flex";
});
var heroMode = true;
var anchor = makeRect(481, 507);
anchor.getBoundingClientRect = function () { return anchor; };
anchor.closest = function (selector) {
  return heroMode && selector.indexOf("hero") !== -1 ? anchor : null;
};
root.props.ref.current = anchor;

/* The layout effect measures the natural card height to centre the right-hand
   card. The real DOM card is in the tree; give its ref a plain 471px box. */
let cardNode = findOne(tree, function (node) {
  return node.props && node.props.className === "dsh-fs-card";
});
check("卡片 ref 已挂上", !!(cardNode.props.ref && cardNode.props.ref.current === null));
cardNode.props.ref.current = { getBoundingClientRect: function () { return { height: 471 }; } };

var listenerCountBefore = windowListeners.length;
flushLayout();
tree = renderPass();

let card = findOne(tree, function (node) { return node.props && node.props.className === "dsh-fs-card"; });
check("新会话渲染：向右开（left=100%+10，bottom=auto）",
  card.props["data-placement"] === "right"
    && card.props.style.left === "calc(100% + 10px)" && card.props.style.bottom === "auto",
  JSON.stringify({ placement: card.props["data-placement"], left: card.props.style.left, bottom: card.props.style.bottom }));
check("新会话渲染：inline top 为居中后的偏移，transform 清掉默认的 translateX",
  card.props.style.top === "-222px" && card.props.style.transform === "none",
  JSON.stringify({ top: card.props.style.top, transform: card.props.style.transform }));
check("新会话渲染：没有 maxHeight、没有 overflowY 滚动条",
  card.props.style.maxHeight === undefined && card.props.style.overflowY === undefined
    && card.props.style.overflow === undefined && card.props.style.overscrollBehavior === undefined,
  JSON.stringify({ maxHeight: card.props.style.maxHeight, overflowY: card.props.style.overflowY }));
check("卡片宽度恢复为 296px content-box（没加 box-sizing）",
  bundle.includes("width:296px;padding:12px 14px 10px;border-radius:14px;")
    && !bundle.includes("box-sizing:border-box;width:325px"));
check("布局监听 resize 与 capture 阶段 scroll",
  windowListeners.slice(listenerCountBefore).some(function (l) { return l.name === "resize"; })
    && windowListeners.slice(listenerCountBefore).some(function (l) { return l.name === "scroll" && l.capture === true; }),
  "added=" + windowListeners.slice(listenerCountBefore).map(function (l) { return l.name + (l.capture ? ":capture" : ""); }).join(","));

/* A docked conversation is not hero: the card must go back above the anchor. */
heroMode = false; anchor.top = 741; anchor.bottom = 767;
flushLayout();
tree = renderPass();
card = findOne(tree, function (node) { return node.props && node.props.className === "dsh-fs-card"; });
check("离开 hero：恢复向上开（仍是 CSS 的 bottom 定位）",
  card.props["data-placement"] === "above" && card.props.style.bottom === "calc(100% + 10px)"
    && card.props.style.top === "auto" && card.props.style.left === undefined
    && card.props.style.transform === undefined && card.props.style.maxHeight === undefined,
  JSON.stringify({ placement: card.props["data-placement"], top: card.props.style.top, bottom: card.props.style.bottom }));

/* Near the top of the viewport the card opens below. */
anchor.top = 80; anchor.bottom = 106;
flushLayout();
tree = renderPass();
card = findOne(tree, function (node) { return node.props && node.props.className === "dsh-fs-card"; });
check("按钮移到顶部后翻转为向下开",
  card.props["data-placement"] === "below" && card.props.style.top === "calc(100% + 10px)"
    && card.props.style.bottom === "auto" && card.props.style.maxHeight === undefined,
  JSON.stringify({ placement: card.props["data-placement"], top: card.props.style.top }));

/* Hero in a short window: quickPopoverRightTop's clamp is applied to the inline top. */
heroMode = true; sandbox.window.innerHeight = 500; anchor.top = 400; anchor.bottom = 426;
flushLayout();
tree = renderPass();
card = findOne(tree, function (node) { return node.props && node.props.className === "dsh-fs-card"; });
check("矮窗口的右侧卡片：inline top 采用 clamp 后的值（-383px）",
  card.props["data-placement"] === "right" && card.props.style.top === "-383px",
  JSON.stringify({ top: card.props.style.top }));
sandbox.window.innerHeight = 820;

/* ---- 3. naming: 纯色背景 / 背景配置 ---- */
const texts = [];
walk(tree, function (node) {
  if (node.type === "style") return;
  if (typeof node === "string") texts.push(node);
});
check("快捷面板：开关已叫「纯色背景」", texts.indexOf("纯色背景") !== -1 && texts.indexOf("皮肤") === -1,
  texts.filter(function (t) { return /背景|皮肤/.test(t); }).join(" | "));
check("快捷面板：分组标题为「背景配置」", texts.indexOf("背景配置") !== -1);

/* The settings page uses the same words: a 背景配置 group, a 纯色背景 switch,
   and the per-season strength is now 背景浓度. */
function textOfSettings(tree) {
  var out = [];
  walk(tree, function (node) {
    if (typeof node === "string") out.push(node);
    else if (node.props && node.props.className === "dsh-fs-caption") out.push(node.children.join(""));
  });
  return out.join("|");
}
layoutEffects = [];
var settingsTree = renderNode({ type: Settings, props: { configForm: null }, children: [] }, "", "settings");
var settingsText = textOfSettings(settingsTree);
check("设置页：分组标题为「背景配置」", settingsText.indexOf("背景配置") !== -1);
check("设置页：开关叫「纯色背景」", settingsText.indexOf("纯色背景") !== -1);
check("设置页：不再出现「皮肤」字样", settingsText.indexOf("皮肤") === -1,
  settingsText.slice(Math.max(0, settingsText.indexOf("皮肤") - 20), settingsText.indexOf("皮肤") + 20));
var advancedTab = findOne(settingsTree, function (node) {
  return node.props && node.props.role === "tab" && textOf(node).indexOf("高级") === 0;
});
advancedTab.props.onClick();
layoutEffects = [];
settingsTree = renderNode({ type: Settings, props: { configForm: null }, children: [] }, "", "settings");
settingsText = textOfSettings(settingsTree);
check("设置页高级：浓度改叫「背景浓度」", settingsText.indexOf("背景浓度") !== -1 && settingsText.indexOf("页面皮肤浓度") === -1,
  settingsText.slice(Math.max(0, settingsText.indexOf("背景浓度") - 10), settingsText.indexOf("背景浓度") + 20));
check("设置页高级：不再出现「皮肤」字样", settingsText.indexOf("皮肤") === -1);

console.log("\n" + (failures === 0 ? "全部通过" : failures + " 项失败"));
process.exit(failures === 0 ? 0 : 1);
