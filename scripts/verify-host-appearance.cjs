/* Regression test for the Host-backed appearance controls.

   Runs the real built client bundle against a fake theme service, renders the
   quick popover and the settings page, and checks:
   - both surfaces contain the same three Host preferences;
   - the selected item follows the persisted preference, not just light/dark;
   - clicks go through the Host theme service and both surfaces follow;
   - external Host changes (the built-in Appearance row) update both surfaces;
   - unloading removes the listener and disables writes. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
const bundle = fs.readFileSync(path.join(ROOT, "lib", "client.js"), "utf8");

/* ---- a minimal hook-aware renderer (no React dependency needed) ---- */
const hookStore = new Map();
let currentHooks = null;

function enterHooks(key) {
  var hooks = hookStore.get(key);
  if (!hooks) {
    hooks = [];
    hookStore.set(key, hooks);
  }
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
    return [slot.value, function (next) {
      slot.value = typeof next === "function" ? next(slot.value) : next;
    }];
  },
  /* useSlot stores { value }, so a ref has to unwrap one level or every
     component reading ref.current gets undefined. */
  useRef: function (init) { return useSlot(function () { return { current: init }; }).value; },
  useSyncExternalStore: function (subscribe, getSnapshot) { return getSnapshot(); },
  useCallback: function (fn) { return fn; },
  useMemo: function (fn) { return fn(); },
  useEffect: function () { currentHooks.index++; },
  useLayoutEffect: function () { currentHooks.index++; },
  Fragment: "Fragment"
};

function renderNode(node, path, keyHint) {
  if (node === null || node === undefined || typeof node === "boolean") return null;
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) {
    return node.map(function (child, index) {
      return renderNode(child, path, (child && child.props && child.props.key != null ? child.props.key : "#" + index));
    });
  }
  var element = node;
  if (typeof element.type === "function") {
    var name = element.type.name || "component";
    var key = path + "/" + name + ":" + (element.props.key != null ? element.props.key : keyHint || "");
    enterHooks(key);
    return renderNode(element.type(element.props), key, "");
  }
  if (element.type === React.Fragment) {
    return renderNode(element.children, path, keyHint);
  }
  var children = element.children.map(function (child, index) {
    return renderNode(child, path + "/" + String(element.type) + "[" + index + "]", "");
  });
  return { type: element.type, props: element.props || {}, children: children };
}

function walk(node, visit) {
  if (node === null || node === undefined) return;
  if (Array.isArray(node)) { node.forEach(function (child) { walk(child, visit); }); return; }
  if (typeof node === "string") return;
  visit(node);
  if (node.children) walk(node.children, visit);
}

function textOf(node) {
  if (node === null || node === undefined) return "";
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (typeof node === "string") return node;
  return (node.children || []).map(textOf).join("");
}

function findOne(root, predicate) {
  var found = null;
  walk(root, function (node) { if (!found && predicate(node)) found = node; });
  if (!found) throw new Error("expected element not found");
  return found;
}

function buttonByLabel(root, label) {
  return findOne(root, function (node) {
    return node.type === "button" && textOf(node).replace(/[^\u4e00-\u9fff]/g, "") === label;
  });
}

function appearanceButtons(root) {
  var group = findOne(root, function (node) {
    return node.props && (node.props.className === "dsh-fs-appearance"
      || (node.props.role === "radiogroup" && node.props["aria-label"] === "页面外观"));
  });
  var buttons = [];
  walk(group, function (node) { if (node.type === "button") buttons.push(node); });
  return buttons;
}

function selectedText(root) {
  return appearanceButtons(root).filter(function (button) {
    return button.props["aria-pressed"] === "true" || button.props["aria-checked"] === "true";
  }).map(function (button) { return textOf(button).replace(/[^\u4e00-\u9fff]/g, ""); }).join(",");
}

function labels(root) {
  return appearanceButtons(root).map(function (button) { return textOf(button).replace(/[^\u4e00-\u9fff]/g, ""); });
}

/* ---- fake Host theme service ---- */
var themeSnapshot = { preference: "system", active: { colorScheme: "light" } };
var themeChangeListeners = [];
var setThemeCalls = [];

const fakeTheme = {
  getTheme: function () { return themeSnapshot; },
  setTheme: function (preference) {
    setThemeCalls.push(preference);
    themeSnapshot = {
      preference: preference,
      active: { colorScheme: preference === "dark" ? "dark" : preference === "light" ? "light" : "light" }
    };
    themeChangeListeners.slice().forEach(function (listener) { listener(themeSnapshot); });
  },
  overrideTokens: function () { return function () {}; }
};

const sandbox = {
  /* The artwork surfaces attach a resize listener on window and the particle
     layer listens for pointer moves, so the harness window needs the same
     add/removeEventListener pair a real one has. */
  window: {
    __ModuleLoader__: { load: function (options) { sandbox.entry = options; } },
    addEventListener: function () {}, removeEventListener: function () {},
    innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1
  },
  document: {
    /* Elements the canvas-surface code creates need the whole lifecycle it
       uses: remove() on teardown, and attribute get/set for the artwork tags. */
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
      appendChild: function () {},
      hasAttribute: function (name) {
        if (name === "data-ds-dark-theme") return themeSnapshot.active.colorScheme === "dark";
        return false;
      },
      attributes: []
    },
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
vm.runInContext(bundle, sandbox, { filename: "lib/client.js" });

const plugin = sandbox.entry.factory(function (name) {
  if (name === "react") return React;
  if (name === "react-dom") return { createPortal: function (x) { return x; } };
  throw new Error("unexpected require " + name);
});

var Quick = null;
var Settings = null;
const disposers = [];
const fakeCtx = {
  theme: fakeTheme,
  locale: { register: function () { return function () {}; } },
  slots: {
    inject: function (slot, fn) { fn(); return function () {}; },
    register: function (options, component) {
      /* conversation.input.left now carries two registrations: the visible
         quick entry and the invisible token-signal bridge. Match on the entry
         id, or the harness grabs the bridge and renders nothing. */
      if (options.name === "conversation.input.left" && options.id === "four-seasons-quick") Quick = component;
      if (options.name === "settings.section") Settings = component;
      return function () {};
    }
  },
  configForms: { get: function () { return null; } },
  on: function (name, listener) {
    if (name !== "theme/change") throw new Error("unexpected event " + name);
    themeChangeListeners.push(listener);
    return function () {
      var index = themeChangeListeners.indexOf(listener);
      if (index !== -1) themeChangeListeners.splice(index, 1);
    };
  },
  effect: function (fn) {
    var dispose = fn();
    if (typeof dispose === "function") disposers.push(dispose);
    return dispose;
  }
};

plugin.apply(fakeCtx);
if (!Quick || !Settings) throw new Error("plugin did not register both surfaces");

function quickTree() {
  return renderNode({ type: Quick, props: { configForm: null }, children: [] }, "", "quick");
}

function openQuick() {
  var tree = quickTree();
  var icon = findOne(tree, function (node) { return node.props && node.props.className === "dsh-fs-icon"; });
  icon.props.onClick();
  return quickTree();
}

function settingsTree() {
  return renderNode({ type: Settings, props: { configForm: null }, children: [] }, "", "settings");
}

var quick = openQuick();
console.log("快捷面板外观选项:", labels(quick).join(" / "), "；当前:", selectedText(quick));
if (labels(quick).join(",") !== "浅色,深色,跟随系统") throw new Error("quick labels differ from Host appearance");
if (selectedText(quick) !== "跟随系统") throw new Error("quick selection must follow the persisted preference");

var settings = settingsTree();
console.log("设置页外观选项:", labels(settings).join(" / "), "；当前:", selectedText(settings));
if (labels(settings).join(",") !== "浅色,深色,跟随系统") throw new Error("settings labels differ from Host appearance");
if (selectedText(settings) !== "跟随系统") throw new Error("settings selection must follow the persisted preference");

buttonByLabel(quick, "深色").props.onClick();
if (themeSnapshot.preference !== "dark" || setThemeCalls[setThemeCalls.length - 1] !== "dark") throw new Error("quick click did not reach Host theme.setTheme(dark)");
quick = quickTree();
settings = settingsTree();
console.log("快捷面板点击 深色 后:", selectedText(quick), "/", selectedText(settings));
if (selectedText(quick) !== "深色" || selectedText(settings) !== "深色") throw new Error("both surfaces must follow a quick-panel change");

buttonByLabel(settings, "浅色").props.onClick();
if (themeSnapshot.preference !== "light" || setThemeCalls[setThemeCalls.length - 1] !== "light") throw new Error("settings click did not reach Host theme.setTheme(light)");
quick = quickTree();
settings = settingsTree();
console.log("设置页点击 浅色 后:", selectedText(quick), "/", selectedText(settings));
if (selectedText(quick) !== "浅色" || selectedText(settings) !== "浅色") throw new Error("both surfaces must follow a settings-page change");

/* Built-in Appearance row changes the same Host preference. Simulate an OS
   scheme change while preference is system: system stays selected, resolved
   colorScheme becomes dark. */
themeSnapshot = { preference: "system", active: { colorScheme: "dark" } };
themeChangeListeners.slice().forEach(function (listener) { listener(themeSnapshot); });
quick = quickTree();
settings = settingsTree();
console.log("外部切换为 跟随系统（系统当前深色）后:", selectedText(quick), "/", selectedText(settings));
if (selectedText(quick) !== "跟随系统" || selectedText(settings) !== "跟随系统") throw new Error("external Host change must update both surfaces");
var card = findOne(quick, function (node) { return node.props && node.props.className === "dsh-fs-card"; });
if (!card) throw new Error("quick card missing");

/* Unload: the Host event listener must be removed and writes must stop. */
disposers.forEach(function (dispose) { dispose(); });
var before = setThemeCalls.length;
themeSnapshot = { preference: "dark", active: { colorScheme: "dark" } };
themeChangeListeners.slice().forEach(function (listener) { listener(themeSnapshot); });
if (setThemeCalls.length !== before) throw new Error("unload triggered a theme write");
if (themeChangeListeners.length !== 0) throw new Error("theme listener leaked after unload");
quick = quickTree();
if (!appearanceButtons(quick).every(function (button) { return button.props.disabled === true; })) throw new Error("controls should be disabled after unload");

console.log("\n通过：三项外观与 DSH 宿主同步，双入口一致，卸载后不再写入。");
