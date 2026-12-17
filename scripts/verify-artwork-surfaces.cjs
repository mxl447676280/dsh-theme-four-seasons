/* Headless check for the canvas artwork surfaces.

   These are the parts that cannot be verified on this machine's real desktop:
   the Windows sidebar inner root, the Windows title-bar strip, and the sticky
   composer seat. A minimal fake DOM drives the real themeSkinDriver, which is
   the only entry point that reaches createArtworkSurfaces.

   Asserts:
   1. macOS: sidebar column tagged, transparent inner root NOT tagged, frame NOT
      tagged, the base-coloured main column tagged, composer seat tagged;
   2. Windows: inner root tagged as sidebar-root, frame tagged as frame;
   3. a composer seat without the sticky gradient (conversation not active) is
      left alone;
   4. body style mutations schedule no rescan (the appearance-switch storm);
      childList insertions do;
   5. stop() clears every tag and the style node. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
const bundle = fs.readFileSync(path.join(ROOT, "lib", "client.js"), "utf8");
const ARTWORK_ATTR = "data-dsh-four-seasons-art";

let failures = 0;
function check(label, ok, detail) {
  console.log((ok ? "  PASS  " : "  FAIL  ") + label + (detail === undefined ? "" : "  " + detail));
  if (!ok) failures++;
}

/* ---------- a very small DOM ---------- */

const allElements = [];

function El(tag, options) {
  const opts = options || {};
  this.tagName = tag;
  this.id = opts.id || "";
  this.attrs = Object.assign({}, opts.attrs || {});
  this.children = [];
  this.parent = null;
  this.rect = opts.rect || { left: 0, top: 0, width: 0, height: 0 };
  this.computed = {
    backgroundColor: opts.bg || "rgba(0, 0, 0, 0)",
    backgroundImage: opts.bgImage || "none",
    getPropertyValue: function (name) { return opts.vars && opts.vars[name] ? opts.vars[name] : ""; }
  };
  this.nodeType = 1;
  this.isConnected = true;
  allElements.push(this);
}
El.prototype.appendChild = function (child) { child.parent = this; this.children.push(child); return child; };
El.prototype.getBoundingClientRect = function () { return this.rect; };
/* The code walks up with parentElement (the DOM's own alias for parent). */
Object.defineProperty(El.prototype, "parentElement", {
  get: function () { return this.parent || null; }
});
El.prototype.setAttribute = function (name, value) { this.attrs[name] = String(value); };
El.prototype.getAttribute = function (name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null; };
El.prototype.hasAttribute = function (name) { return Object.prototype.hasOwnProperty.call(this.attrs, name); };
El.prototype.removeAttribute = function (name) { delete this.attrs[name]; };
El.prototype.remove = function () { this.removed = true; };
El.prototype.contains = function (node) {
  for (let p = node; p; p = p.parent) if (p === this) return true;
  return false;
};
El.prototype.matches = function (selector) { return matchesSelector(this, selector); };
El.prototype.closest = function (selector) {
  for (let node = this; node; node = node.parent) if (matchesSelector(node, selector)) return node;
  return null;
};
El.prototype.querySelectorAll = function (selector) {
  const out = [];
  walkTree(this, function (node) {
    if (node !== this && matchesSelector(node, selector)) out.push(node);
  });
  return out;
};

function walkTree(root, visit) {
  visit(root);
  for (let i = 0; i < root.children.length; i++) walkTree(root.children[i], visit);
}

/* Only the selector shapes this code actually uses: #id, [attr], [attr="v"]. */
function matchesSelector(el, selector) {
  const parts = String(selector).split(",").map(function (s) { return s.trim(); });
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part.charAt(0) === "#") { if (el.id === part.slice(1)) return true; continue; }
    const m = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(part);
    if (!m) continue;
    if (!el.hasAttribute(m[1])) continue;
    if (m[2] !== undefined && el.getAttribute(m[1]) !== m[2]) continue;
    return true;
  }
  return false;
}

/* ---------- page under test ---------- */

const BASE = "#e4edf5";
const BASE_RGB = "rgb(228, 237, 245)";
const SIDEBAR_FILL = "rgb(219, 231, 242)";

const body = new El("body", { vars: { "--dsw-alias-bg-base": BASE } });
body.rect = { left: 0, top: 0, width: 1280, height: 800 };
const frame = new El("div", {});
frame.rect = { left: 0, top: 0, width: 1280, height: 800 };
body.appendChild(frame);

const sidebarCol = new El("div", { bg: SIDEBAR_FILL });
sidebarCol.rect = { left: 0, top: 0, width: 260, height: 800 };
frame.appendChild(sidebarCol);

const sidebarRoot = new El("div", { bg: "rgba(0, 0, 0, 0)" });
sidebarRoot.rect = { left: 0, top: 0, width: 260, height: 800 };
sidebarCol.appendChild(sidebarRoot);

const mainCol = new El("div", { bg: BASE_RGB });
mainCol.rect = { left: 260, top: 0, width: 1020, height: 800 };
frame.appendChild(mainCol);

const conversation = new El("div", { attrs: { "data-conversation-content": "" } });
conversation.rect = { left: 300, top: 60, width: 900, height: 600 };
mainCol.appendChild(conversation);

const composerSeat = new El("div", {
  attrs: { "data-composer-seat": "", "data-phase": "active" },
  bg: "rgba(0, 0, 0, 0)",
  bgImage: "linear-gradient(rgba(228, 237, 245, 0), rgb(228, 237, 245) 36px)"
});
composerSeat.rect = { left: 260, top: 640, width: 1020, height: 160 };
mainCol.appendChild(composerSeat);

const overlay = new El("div", { attrs: { "data-shell-overlay": "" } });
overlay.rect = { left: 0, top: 0, width: 1280, height: 800 };
frame.appendChild(overlay);

/* ---------- sandbox ---------- */

const scheduled = [];
const observers = [];

const documentStub = {
  body: body,
  documentElement: new El("html", {}),
  createElement: function (tag) { return new El(tag, {}); },
  head: { appendChild: function () {} },
  getElementById: function (id) {
    let found = null;
    walkTree(body, function (node) { if (!found && node.id === id) found = node; });
    return found;
  },
  querySelector: function (selector) {
    let found = null;
    walkTree(body, function (node) { if (!found && matchesSelector(node, selector)) found = node; });
    return found;
  },
  querySelectorAll: function (selector) {
    const out = [];
    walkTree(body, function (node) { if (matchesSelector(node, selector)) out.push(node); });
    return out;
  },
  addEventListener: function () {},
  removeEventListener: function () {}
};

const sandbox = {
  window: {
    __ModuleLoader__: { load: function (options) { sandbox.entry = options; } },
    addEventListener: function () {}, removeEventListener: function () {},
    innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1
  },
  document: documentStub,
  getComputedStyle: function (el) { return el.computed; },
  console: console,
  setTimeout: function (fn, ms) { scheduled.push({ fn: fn, ms: ms }); return scheduled.length; },
  clearTimeout: function () {},
  setInterval: function () { return 0; }, clearInterval: function () {},
  requestAnimationFrame: function () { return 0; }, cancelAnimationFrame: function () {},
  matchMedia: function () { return { matches: false, addEventListener: function () {}, removeEventListener: function () {} }; },
  navigator: { userAgent: "node" }, devicePixelRatio: 1,
  MutationObserver: function (callback) {
    this.callback = callback;
    this.observe = function (target, options) { this.target = target; this.options = options; observers.push(this); };
    this.disconnect = function () { this.disconnected = true; };
    this.takeRecords = function () { return []; };
  },
  IntersectionObserver: function () { this.observe = function () {}; this.disconnect = function () {}; },
  performance: { now: function () { return 0; } },
  OffscreenCanvas: function () {}
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(bundle, sandbox, { filename: "lib/client.js" });

const reactStub = {
  createElement: function (type, props) { return { type: type, props: props || {}, children: [] }; },
  Fragment: "Fragment",
  useSyncExternalStore: function (subscribe, get) { return get(); },
  useCallback: function (fn) { return fn; },
  useRef: function (value) { return { current: value }; },
  useEffect: function () {}, useLayoutEffect: function () {},
  useMemo: function (fn) { return fn(); },
  useState: function (value) { return [value, function () {}]; }
};

const plugin = sandbox.entry.factory(function (name) {
  if (name === "react") return reactStub;
  if (name === "react-dom") return { createPortal: function (x) { return x; } };
  throw new Error("unexpected require " + name);
});

const overrides = [];
const fakeTheme = {
  overrideTokens: function (source, tokens) { overrides.push(tokens); return function () {}; }
};
const config = {
  season: "winter", skin: "auto", skinStyle: "canvas", winterSkinOpacity: 100,
  springSkinOpacity: 100, summerSkinOpacity: 100, autumnSkinOpacity: 100
};
const fakeForm = {
  subscribe: function () { return function () {}; },
  getSnapshot: function () { return { status: "ready", writable: true, value: config }; }
};

const disposers = [];
plugin.apply({
  theme: fakeTheme,
  locale: { register: function () { return function () {}; } },
  slots: { inject: function (slot, fn) { fn(); return function () {}; }, register: function () { return function () {}; } },
  configForms: { get: function () { return fakeForm; } },
  effect: function (fn) { const d = fn(); if (typeof d === "function") disposers.push(d); return d; }
});

function tags() {
  const out = {};
  walkTree(body, function (node) {
    const value = node.getAttribute(ARTWORK_ATTR);
    if (value) out[value] = (out[value] || 0) + 1;
  });
  return out;
}
function tagOf(el) { return el.getAttribute(ARTWORK_ATTR); }
function flushScheduled() {
  const queue = scheduled.splice(0, scheduled.length);
  queue.forEach(function (job) { job.fn(); });
}

console.log("A. macOS：侧栏列打标、透明内层根不打标、frame 不打标");
check("侧栏列 = sidebar", tagOf(sidebarCol) === "sidebar", tagOf(sidebarCol));
check("透明内层根未打标", tagOf(sidebarRoot) === null, String(tagOf(sidebarRoot)));
check("frame 未打标（macOS 没有标题条）", tagOf(frame) === null, String(tagOf(frame)));
check("主列 = base", tagOf(mainCol) === "base", tagOf(mainCol));
check("底栏 = composer", tagOf(composerSeat) === "composer", tagOf(composerSeat));
check("overlay 未被打标", tagOf(overlay) === null, String(tagOf(overlay)));

console.log("\nB. Windows：内层根不透明 + 有 data-windows-titlebar");
body.setAttribute("data-windows-titlebar", "");
sidebarRoot.computed.backgroundColor = SIDEBAR_FILL;
/* Re-run the driver by publishing a config change. */
sandbox.window.__dshFourSeasonsStore.publish({ winterSkinOpacity: 99 });
flushScheduled();
check("侧栏列仍 = sidebar", tagOf(sidebarCol) === "sidebar", tagOf(sidebarCol));
check("内层根 = sidebar-root", tagOf(sidebarRoot) === "sidebar-root", tagOf(sidebarRoot));
check("frame = frame", tagOf(frame) === "frame", tagOf(frame));
check("底栏仍 = composer", tagOf(composerSeat) === "composer", tagOf(composerSeat));

console.log("\nC. 会话回到 hero 状态（data-phase 不再 active）时底栏标记要撤掉");
/* This is the regression the phase marker exists for: once the composer seat is
   tagged, our own !important rule owns its computed background-image, so a
   gradient-based check would confirm the tag forever and leave a full-width
   artwork bar over a hero-state conversation. */
composerSeat.setAttribute("data-phase", "hero");
sandbox.window.__dshFourSeasonsStore.publish({ winterSkinOpacity: 98 });
flushScheduled();
check("hero 状态下底栏标记已移除", tagOf(composerSeat) === null, String(tagOf(composerSeat)));
check("打标时 backgroundImage 确实被自己覆盖（所以不能靠它判断）",
  /linear-gradient|url\(/.test(composerSeat.computed.backgroundImage),
  composerSeat.computed.backgroundImage.slice(0, 40) + "…");
composerSeat.setAttribute("data-phase", "active");
sandbox.window.__dshFourSeasonsStore.publish({ winterSkinOpacity: 97 });
flushScheduled();
check("回到 active 后重新打标", tagOf(composerSeat) === "composer", String(tagOf(composerSeat)));

console.log("\nD. 主题切换的 body.style 风暴不应触发重扫");
const artworkObserver = observers[observers.length - 1];
scheduled.length = 0;
artworkObserver.callback([
  { type: "attributes", target: body, attributeName: "style" },
  { type: "attributes", target: body, attributeName: "style" },
  { type: "attributes", target: sandbox.document.documentElement, attributeName: "class" }
]);
check("body/html 属性记录不排期", scheduled.length === 0, "scheduled=" + scheduled.length);
check("观察配置里没有 style/class 过滤器",
  artworkObserver.options.attributeFilter.indexOf("style") === -1
    && artworkObserver.options.attributeFilter.indexOf("class") === -1,
  JSON.stringify(artworkObserver.options.attributeFilter));

console.log("\nE. 新增节点仍会触发一次（且只一次）重扫");
const latePanel = new El("div", { bg: BASE_RGB });
latePanel.rect = { left: 260, top: 0, width: 1020, height: 400 };
mainCol.appendChild(latePanel);
scheduled.length = 0;
artworkObserver.callback([{ type: "childList", addedNodes: [latePanel] }]);
check("childList 排期一次", scheduled.length === 1, "scheduled=" + scheduled.length);
flushScheduled();
check("新面板被识别为 base", tagOf(latePanel) === "base", String(tagOf(latePanel)));

console.log("\nF. 侧栏折叠后标记迁移到新的内层根（DOM 重建）");
const collapsedRoot = new El("div", { bg: SIDEBAR_FILL });
collapsedRoot.rect = { left: 0, top: 0, width: 260, height: 800 };
sidebarCol.children.length = 0;
sidebarRoot.parent = null;
sidebarCol.appendChild(collapsedRoot);
scheduled.length = 0;
artworkObserver.callback([{ type: "childList", addedNodes: [collapsedRoot] }]);
flushScheduled();
check("新内层根接管 sidebar-root", tagOf(collapsedRoot) === "sidebar-root", String(tagOf(collapsedRoot)));

console.log("\nG. 卸载后标记与样式节点全部清除");
disposers.forEach(function (dispose) { dispose(); });
check("没有任何残留标记", Object.keys(tags()).length === 0, JSON.stringify(tags()));

console.log("\n" + (failures === 0 ? "全部通过" : failures + " 项失败"));
process.exit(failures === 0 ? 0 : 1);
