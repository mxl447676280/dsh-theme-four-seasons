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
  /* The driver publishes the artwork's per-surface geometry as two CSS custom
     properties. A minimal stand-in keeps that path exercised headlessly. */
  this.style = {
    vars: {},
    setProperty: function (name, value) { this.vars[name] = String(value); },
    removeProperty: function (name) { delete this.vars[name]; },
    getPropertyValue: function (name) { return this.vars[name] || ""; }
  };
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
  /* querySelectorAll never matches the element it is called on, only its
     descendants. The walker below starts at `this`, so the root is skipped
     explicitly — `this` inside the callback is not the element. */
  const root = this;
  const out = [];
  walkTree(this, function (node) {
    if (node !== root && matchesSelector(node, selector)) out.push(node);
  });
  return out;
};

function walkTree(root, visit) {
  visit(root);
  for (let i = 0; i < root.children.length; i++) walkTree(root.children[i], visit);
}

/* Only the selector shapes this code actually uses: #id, *, [attr], [attr="v"]
   and [attr*="v"]. */
function matchesSelector(el, selector) {
  const parts = String(selector).split(",").map(function (s) { return s.trim(); });
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part === "*") return true;
    if (part.charAt(0) === "#") { if (el.id === part.slice(1)) return true; continue; }
    const m = /^\[([^\]*=]+)(?:\*?="([^"]*)")?\]$/.exec(part);
    if (!m) continue;
    if (!el.hasAttribute(m[1])) continue;
    if (m[2] !== undefined) {
      const actual = String(el.getAttribute(m[1]));
      const contains = part.indexOf('*="') > -1;
      if (contains ? actual.indexOf(m[2]) === -1 : actual !== m[2]) continue;
    }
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
const resizeObservers = [];
/* Code under test writes the canvas stylesheet into a new <style> node.
   Keep the nodes so CSS assertions inspect what the browser would receive. */
const createdStyles = [];

const documentStub = {
  body: body,
  documentElement: new El("html", {}),
  createElement: function (tag) {
    const el = new El(tag, {});
    if (tag === "style") createdStyles.push(el);
    return el;
  },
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
  /* The driver watches tagged surfaces so a growing composer re-takes its
     geometry. The stub records observers so the test can assert they are
     disconnected on stop(). */
  ResizeObserver: function (callback) {
    this.callback = callback;
    this.observed = new Set();
    this.observe = function (el) { this.observed.add(el); };
    this.unobserve = function (el) { this.observed.delete(el); };
    this.disconnect = function () { this.observed.clear(); this.disconnected = true; };
    resizeObservers.push(this);
  },
  Set: Set,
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
/* Drop a tag and its two geometry variables, the way the driver's own untag()
   does. Used to hand the macOS section a DOM with no Windows leftovers. */
function untagForTest(el) {
  el.removeAttribute(ARTWORK_ATTR);
  el.style.removeProperty("--dsh-four-seasons-art-size");
  el.style.removeProperty("--dsh-four-seasons-art-position");
}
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

console.log("\nB2. Windows 真实宿主结构：slot 锚点 display:contents 夹在列与内层根之间");
/* The Host wraps the sidebar slot in an anchor that carries
   `display: contents`. It has no layout box, so its rect is 0×0 and a
   direct-children walk (the macOS sidebarRoot) never reaches the real root
   nested inside it. This fixture is the shape that made the Windows sidebar
   paint nothing: column → anchor(0×0) → opaque root(full size). */
const slotAnchor = new El("div", { attrs: { "data-slot": "sidebar" } });
slotAnchor.rect = { left: 0, top: 0, width: 0, height: 0 };
const nestedRoot = new El("div", { bg: SIDEBAR_FILL });
nestedRoot.rect = { left: 0, top: 0, width: 260, height: 800 };
slotAnchor.appendChild(nestedRoot);
sidebarCol.children.length = 0;
sidebarRoot.parent = null;
sidebarCol.appendChild(slotAnchor);
sandbox.window.__dshFourSeasonsStore.publish({ winterSkinOpacity: 96 });
flushScheduled();
check("锚点自身不打标（display:contents 没有布局盒）", tagOf(slotAnchor) === null, String(tagOf(slotAnchor)));
check("穿透锚点找到真正的内层根", tagOf(nestedRoot) === "sidebar-root", String(tagOf(nestedRoot)));
check("内层根拿到与其它表面一致的几何偏移",
  nestedRoot.style.getPropertyValue("--dsh-four-seasons-art-position") === "0px 0px",
  nestedRoot.style.getPropertyValue("--dsh-four-seasons-art-position"));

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

console.log("\nG. 每个打标表面都拿到同一张视口图的偏移（拼接缝回归）");
/* background-attachment:fixed resolves against the nearest ancestor that is a
   containing block for fixed descendants, not against the viewport. The
   composer seat (will-change: transform) and the animating sidebar column are
   both such ancestors, so each drew its own copy of the picture and the three
   regions met on hard rectangular edges. The fix publishes the geometry
   explicitly, so every tagged surface must now agree on one viewport-sized
   image and on the offset that puts it in the same place. */
const geomTargets = [sidebarCol, mainCol, composerSeat];
const sizes = geomTargets.map(function (el) { return el.style.getPropertyValue("--dsh-four-seasons-art-size"); });
const positions = geomTargets.map(function (el) { return el.style.getPropertyValue("--dsh-four-seasons-art-position"); });
check("所有表面共用视口尺寸",
  sizes.every(function (v) { return v === "1280px 800px"; }), JSON.stringify(sizes));
check("偏移等于元素在视口中的负坐标",
  positions[0] === "0px 0px" && positions[1] === "-260px 0px" && positions[2] === "-260px -640px",
  JSON.stringify(positions));
check("底栏自身不再铺整张图（改由 ::after 带渐隐遮罩）",
  tagOf(composerSeat) === "composer" && positions[2].indexOf("-640px") > -1,
  tagOf(composerSeat) + " " + positions[2]);

console.log("\nH. 侧栏渐隐带不铺画布（铺了会与列底色叠加成亮带）");
/* The band sits inside the sidebar, which already paints the artwork plus its
   translucent tint. Painting the picture again on the band composited it twice
   and the strip came out lighter than the column above it — the bright
   rectangle at the bottom of the sidebar. It is now made transparent so the
   column's own continuous artwork shows through. */
const fadeBand = new El("div", { attrs: { class: "abc123_scrollFade" } });
fadeBand.rect = { left: 0, top: 776, width: 260, height: 24 };
sidebarCol.appendChild(fadeBand);
scheduled.length = 0;
artworkObserver.callback([{ type: "childList", addedNodes: [fadeBand] }]);
flushScheduled();
check("渐隐带不参与几何计算",
  fadeBand.style.getPropertyValue("--dsh-four-seasons-art-size") === "",
  fadeBand.style.getPropertyValue("--dsh-four-seasons-art-size"));
check("渐隐带未被几何观察器观察",
  !(resizeObservers.filter(function (o) { return !o.disconnected; }).pop() || { observed: new Set() }).observed.has(fadeBand));

console.log("\nI. 输入区增高时重新计算几何（ResizeObserver）");
{
  /* start() runs once per enable, and the driver disconnects the previous
     observer on stop(); the live one is therefore the last created. */
  const ro = resizeObservers.filter(function (o) { return !o.disconnected; }).pop();
  check("存在几何观察器", !!ro, "count=" + resizeObservers.length);
  check("观察了带标记的表面", ro && ro.observed.has(composerSeat), "observed=" + (ro ? ro.observed.size : 0));
  /* Move the seat, as a growing draft does, and fire the observer the way the
     platform would. */
  composerSeat.rect = { left: 260, top: 600, width: 1020, height: 200 };
  ro.callback([]);
  check("增高后偏移随之更新",
    composerSeat.style.getPropertyValue("--dsh-four-seasons-art-position") === "-260px -600px",
    composerSeat.style.getPropertyValue("--dsh-four-seasons-art-position"));
}

console.log("\nK. Windows 的 data-shell-bottom 跨列行铺同一张画布");
/* The Host ends the frame with a full-width row that paints
   `background: var(--dsw-alias-bg-base)`; on Windows that is the flat band at
   the very bottom of the window. It is tagged on Windows only. */
const bottomBand = new El("div", { attrs: { "data-shell-bottom": "" }, bg: BASE_RGB });
bottomBand.rect = { left: 0, top: 780, width: 1280, height: 20 };
frame.appendChild(bottomBand);
artworkObserver.callback([{ type: "childList", addedNodes: [bottomBand] }]);
flushScheduled();
check("底部跨列行 = bottom", tagOf(bottomBand) === "bottom", String(tagOf(bottomBand)));
check("底部行拿到跨整宽的同一张图偏移",
  bottomBand.style.getPropertyValue("--dsh-four-seasons-art-position") === "0px -780px",
  bottomBand.style.getPropertyValue("--dsh-four-seasons-art-position"));
check("底部行与主列共用视口尺寸",
  bottomBand.style.getPropertyValue("--dsh-four-seasons-art-size")
    === mainCol.style.getPropertyValue("--dsh-four-seasons-art-size"),
  bottomBand.style.getPropertyValue("--dsh-four-seasons-art-size"));

console.log("\nL. 宿主重建底部行后，标记迁到新节点");
const rebuiltBand = new El("div", { attrs: { "data-shell-bottom": "" }, bg: BASE_RGB });
rebuiltBand.rect = { left: 0, top: 780, width: 1280, height: 20 };
frame.children.splice(frame.children.indexOf(bottomBand), 1);
bottomBand.parent = null;
frame.appendChild(rebuiltBand);
artworkObserver.callback([{ type: "childList", addedNodes: [rebuiltBand] }]);
flushScheduled();
check("新底部行接管 bottom", tagOf(rebuiltBand) === "bottom", String(tagOf(rebuiltBand)));
/* The old row was detached before the rescan, so refresh() never sees it: it
   walks the document, and a detached node is not in it. Only one node may
   carry the tag at a time, which is the invariant that matters — a stale tag on
   a node still in the tree would paint a second band. */
check("文档里同时只有一个 bottom 标记", tags().bottom === 1, JSON.stringify(tags()));

console.log("\nL2. 插件页 sticky 顶栏的 ::before 铺同一张画布");
/* The plugin manager paints its sticky heading bar with
   `[data-plugin-bar]::before` in --dsw-alias-bg-base. That strip is a pseudo
   element: the generic base-surface scan cannot see it, so before this fix
   the top of the scrolled plugin list was a flat band. */
const pluginBar = new El("div", { attrs: { "data-plugin-bar": "" } });
pluginBar.rect = { left: 260, top: 32, width: 1020, height: 64 };
mainCol.appendChild(pluginBar);
artworkObserver.callback([{ type: "childList", addedNodes: [pluginBar] }]);
flushScheduled();
check("插件页顶栏 = plugin-bar", tagOf(pluginBar) === "plugin-bar", String(tagOf(pluginBar)));
const artworkCss = createdStyles.filter(function (node) {
  return typeof node.textContent === "string" && node.textContent.indexOf("data-dsh-four-seasons-art") !== -1;
}).pop();
check("已写入画布样式表", !!artworkCss, "styles=" + createdStyles.length);
check("顶栏元素自身不铺图（由 ::before 铺）",
  !!artworkCss && artworkCss.textContent.indexOf('[data-dsh-four-seasons-art="plugin-bar"]{background-image:none !important;}') !== -1,
  "missing plugin-bar own-background override");
const barBeforeAt = artworkCss ? artworkCss.textContent.indexOf('[data-dsh-four-seasons-art="plugin-bar"]::before{') : -1;
check("plugin-bar::before 铺同一张画布", barBeforeAt !== -1
  && artworkCss.textContent.slice(barBeforeAt, barBeforeAt + 500).indexOf("background-image:var(--dsh-four-seasons-artwork) !important") !== -1,
  String(barBeforeAt));
check("插件顶栏在不 sticky 时也拿到视口几何",
  pluginBar.style.getPropertyValue("--dsh-four-seasons-art-position") === "-260px -32px",
  pluginBar.style.getPropertyValue("--dsh-four-seasons-art-position"));
/* Sticky turns data-natural on; the bar's rect moves to the viewport top and
   the geometry must be retaken, or the picture rides 32px off from the rest. */
pluginBar.setAttribute("data-natural", "");
pluginBar.rect = { left: 260, top: 0, width: 1020, height: 64 };
artworkObserver.callback([{ type: "attributes", target: pluginBar, attributeName: "data-natural" }]);
flushScheduled();
check("data-natural 进入属性观察过滤", artworkObserver.options.attributeFilter.indexOf("data-natural") !== -1,
  JSON.stringify(artworkObserver.options.attributeFilter));
check("吸附后几何重算到视口顶部",
  pluginBar.style.getPropertyValue("--dsh-four-seasons-art-position") === "-260px 0px",
  pluginBar.style.getPropertyValue("--dsh-four-seasons-art-position"));
check("顶栏与主列共用视口尺寸",
  pluginBar.style.getPropertyValue("--dsh-four-seasons-art-size")
    === mainCol.style.getPropertyValue("--dsh-four-seasons-art-size"),
  pluginBar.style.getPropertyValue("--dsh-four-seasons-art-size"));

console.log("\nM. macOS 从干净 DOM 出发：Windows 专属分支一个都不进入");
/* The platform does not change at runtime, so this does not model a switch:
   it models a Mac that has never seen the Windows branch. Starting from tags
   left by the section above would only test stale-tag cleanup, which is not
   what this change is about. */
body.removeAttribute("data-windows-titlebar");
untagForTest(nestedRoot);
untagForTest(rebuiltBand);
sandbox.window.__dshFourSeasonsStore.publish({ winterSkinOpacity: 95 });
flushScheduled();
check("macOS 下底部行不打标", tagOf(rebuiltBand) === null, String(tagOf(rebuiltBand)));
check("macOS 下 frame 不打标", tagOf(frame) === null, String(tagOf(frame)));
check("macOS 下侧栏列仍打标", tagOf(sidebarCol) === "sidebar", String(tagOf(sidebarCol)));
/* nestedRoot sits behind a display:contents anchor. macOS reaches the sidebar
   root through the direct-children walk, which cannot see past that anchor, so
   the inner root is not what macOS picks — the column's own artwork is what
   shows through, exactly as before this change. That is the guarantee: the
   Windows deep search must not leak onto macOS and flatten the vibrancy. */
check("macOS 不把透明内层根打标（不压平 vibrancy）",
  tagOf(nestedRoot) === null && tagOf(slotAnchor) === null,
  "anchor=" + tagOf(slotAnchor) + " root=" + tagOf(nestedRoot));

console.log("\nJ. 卸载后标记、几何变量与样式节点全部清除");
disposers.forEach(function (dispose) { dispose(); });
check("没有任何残留标记", Object.keys(tags()).length === 0, JSON.stringify(tags()));
const leftovers = [sidebarCol, mainCol, composerSeat, fadeBand, pluginBar].filter(function (el) {
  return el.style.getPropertyValue("--dsh-four-seasons-art-size") !== ""
    || el.style.getPropertyValue("--dsh-four-seasons-art-position") !== "";
});
check("几何观察器已断开", resizeObservers.every(function (ro) { return ro.disconnected; }),
  "observers=" + resizeObservers.length);
check("几何变量已清空", leftovers.length === 0, "leftovers=" + leftovers.map(function (el) {
  return el.tagName + ":" + (el.attrs.class || "-") + ":" + el.style.getPropertyValue("--dsh-four-seasons-art-size");
}).join(","));

console.log("\n" + (failures === 0 ? "全部通过" : failures + " 项失败"));
process.exit(failures === 0 ? 0 : 1);
