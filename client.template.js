/* Every line below lives inside the Lazy-CJS factory: the bundle is served as a
   classic <script> (no type=module), so module syntax and a bare top-level
   require() would both be fatal syntax/reference errors. */
window.__ModuleLoader__.load({
  id: "dsh-theme-four-seasons",
  factory: function (require) {

import engine from "./seasons-engine.js";
import skin from "./seasons-skin.js";
import palette from "./seasons-palette.js";

var React = require("react");
var ReactDOM = require("react-dom");
var h = React.createElement;

var PACKAGE = "dsh-theme-four-seasons";
/* The one place the plugin's display name is written. The settings header, the
   popover title, its footer hint and the settings-nav label all read it, so a
   rename is one edit rather than four strings that quietly drift apart. */
var DISPLAY_NAME = "四季";
/* configForms is keyed by the profile entry id from cordis.patch.yml, not the package name. */
var ENTRY = "four-seasons";
var OVERLAY_ID = "dsh-four-seasons-layer";
var SKIN_ID = "dsh-four-seasons-skin";
var SKIN_STYLE_ID = "dsh-four-seasons-skin-style";
/* ---------- season metadata: the one table ----------

   Every name, glyph and order the plugin knows about a season lives HERE, and
   everything else is derived from it. It used to be five separate tables
   (SEASON_LABELS, SKIN_LABELS, SEASON_NOUN, SEASON_META, SEASON_GLYPH) spread
   over four files, which meant renaming a season was a four-file edit that was
   easy to do halfway. The names are the two-character nouns rather than the
   bare 春/夏/秋/冬, so "夏萤" in a selector and "夏萤数量" on a slider are
   visibly the same season.

   Declared before every consumer: the settings page module is inlined EARLIER
   in the bundle than the popover, and `var` hoists the declaration but not the
   assignment, so a table declared below its first use reads as undefined. */
var SEASON_META = [
  { key: 'spring', noun: '春樱', glyph: '\uD83C\uDF38' },
  { key: 'summer', noun: '夏萤', glyph: '\uD83C\uDF3F' },
  { key: 'autumn', noun: '秋枫', glyph: '\uD83C\uDF41' },
  { key: 'winter', noun: '冬雪', glyph: '\u2744' }
];

/* Selector order, including the leading "auto" cell. */
var SEASON_ORDER = ['auto', 'spring', 'summer', 'autumn', 'winter'];

/* Derived views. Built from SEASON_META so they cannot disagree with it. */
var SEASON_NOUN = {};
var SEASON_LABELS = { auto: '跟随季节' };
var SEASON_GLYPH = { auto: '\u274B' };
for (var si = 0; si < SEASON_META.length; si++) {
  var seasonMeta = SEASON_META[si];
  SEASON_NOUN[seasonMeta.key] = seasonMeta.noun;
  SEASON_LABELS[seasonMeta.key] = seasonMeta.noun;
  SEASON_GLYPH[seasonMeta.key] = seasonMeta.glyph;
}

/* The skin selector is the same table plus an "off" entry. */
var SKIN_LABELS = { auto: '跟随季节', off: '不显示背景' };
for (var sk = 0; sk < SEASON_META.length; sk++) {
  SKIN_LABELS[SEASON_META[sk].key] = SEASON_META[sk].noun;
}

/* ---------- host appearance metadata ----------

   These are the same three preferences as DSH's own Appearance row. The
   plugin deliberately keeps no day/night config of its own: the Host theme
   runtime remains the single source of truth, and this table only supplies
   the shared labels and glyphs for the two plugin surfaces. */
var HOST_APPEARANCE_META = [
  { key: 'light', label: '浅色', glyph: '\u2600' },
  { key: 'dark', label: '深色', glyph: '\u263E' },
  { key: 'system', label: '跟随系统', glyph: '\u25D0' }
];

/* ---------- shared snapshot ---------- */

function useConfigSnapshot(form) {
  var subscribe = React.useCallback(function (listener) {
    if (!form) return function () {};
    return form.subscribe(listener);
  }, [form]);
  var getSnapshot = React.useCallback(function () {
    if (!form) return EMPTY;
    return form.getSnapshot();
  }, [form]);
  return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

var EMPTY = { status: "loading", value: undefined };

/* ---------- theme ---------- */

function useDarkTheme() {
  var read = function () {
    return document.body.hasAttribute("data-ds-dark-theme");
  };
  var [dark, setDark] = React.useState(read);
  React.useEffect(function () {
    var observer = new MutationObserver(function () { setDark(read()); });
    /* No "style" in the filter: an appearance switch rewrites every theme token
       on body.style, and none of those writes can change the dark flag. */
    observer.observe(document.body, { attributes: true, attributeFilter: ["class", "data-ds-dark-theme"] });
    if (document.documentElement) observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-ds-theme-source"] });
    return function () { observer.disconnect(); };
  }, []);
  return dark;
}

/* ---------- host appearance bridge ----------

   Read the persisted preference, not just the resolved light/dark value:
   "system" must stay selected even while the OS currently resolves to light.
   theme/change is the Host's documented refresh signal, so the controls stay
   in sync with the built-in Appearance row and with OS changes. */
var HOST_APPEARANCE_EMPTY = { available: false, preference: '', colorScheme: '' };
var hostAppearanceSnapshot = HOST_APPEARANCE_EMPTY;
var hostAppearanceListeners = [];
var hostAppearanceRuntime = null;

function readHostAppearance() {
  return hostAppearanceSnapshot;
}

function subscribeHostAppearance(listener) {
  hostAppearanceListeners.push(listener);
  return function () {
    var index = hostAppearanceListeners.indexOf(listener);
    if (index !== -1) hostAppearanceListeners.splice(index, 1);
  };
}

function publishHostAppearance(snapshot) {
  var preference = snapshot && typeof snapshot.preference === 'string' ? snapshot.preference : '';
  var active = !!(snapshot && snapshot.active);
  var next = active && preference ? {
    available: true,
    preference: preference,
    colorScheme: snapshot.active.colorScheme === 'dark' ? 'dark' : 'light'
  } : HOST_APPEARANCE_EMPTY;
  if (hostAppearanceSnapshot.available === next.available
      && hostAppearanceSnapshot.preference === next.preference
      && hostAppearanceSnapshot.colorScheme === next.colorScheme) return;
  hostAppearanceSnapshot = next;
  var listeners = hostAppearanceListeners.slice();
  for (var i = 0; i < listeners.length; i++) listeners[i]();
}

function useHostAppearance() {
  return React.useSyncExternalStore(subscribeHostAppearance, readHostAppearance, readHostAppearance);
}

function setHostAppearance(preference) {
  if (!hostAppearanceRuntime || typeof hostAppearanceRuntime.setTheme !== 'function') return false;
  if (preference !== 'light' && preference !== 'dark' && preference !== 'system') return false;
  try {
    hostAppearanceRuntime.setTheme(preference);
    return true;
  } catch (error) {
    return false;
  }
}

function useReducedMotion(mode) {
  var media = React.useMemo(function () {
    return typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  }, []);
  var [system, setSystem] = React.useState(function () { return media ? media.matches : false; });
  React.useEffect(function () {
    if (!media) return undefined;
    var handler = function (event) { setSystem(event.matches); };
    if (media.addEventListener) media.addEventListener("change", handler);
    else if (media.addListener) media.addListener(handler);
    return function () {
      if (media.removeEventListener) media.removeEventListener("change", handler);
      else if (media.removeListener) media.removeListener(handler);
    };
  }, [media]);
  if (mode === "force") return true;
  if (mode === "ignore") return false;
  return system;
}

/* ---------- typing detection ---------- */

/* ---------- token usage ---------- */

function readNumber(source, key) {
  if (!source || typeof source !== "object") return 0;
  var value = source[key];
  return typeof value === "number" && isFinite(value) && value > 0 ? value : 0;
}

/* 会话作用域插槽会注入 useProjection；拿不到时整个特效降级为静默档。 */
function useTokenSignal(useProjection) {
  var sampler = React.useMemo(function () { return engine.createFlowSampler({ windowMs: 30000 }); }, []);
  var [signal, setSignal] = React.useState({ mult: 1, occupancy: 0, cumulative: 0, rate: 0, delta: 0 });
  var lastCumulative = React.useRef(null);
  var lastRate = React.useRef(0);
  var lastIdle = React.useRef(false);
  var pendingDelta = React.useRef(0);

  var usage = typeof useProjection === "function" ? useProjection("tokenUsage") : null;
  var pressure = typeof useProjection === "function" ? useProjection("contextPressure") : null;

  var cumulative = readNumber(usage, "uncachedInputTokens") + readNumber(usage, "outputTokens") + readNumber(usage, "cacheReadTokens") + readNumber(usage, "cacheWriteTokens");
  var projected = readNumber(pressure, "projectedTokens") || readNumber(pressure, "pressureTokens");
  var windowSize = readNumber(pressure, "contextWindow");
  var occupancy = windowSize > 0 ? Math.min(projected / windowSize, 1) : 0;

  React.useEffect(function () {
    var previous = lastCumulative.current;
    var at = Date.now();
    /* The sampler is cumulative-based: it derives the delta itself from the
       previous cumulative value. Feeding it the delta made rate absurd (and
       sometimes negative), and passing a timestamp as occupancy pinned
       occupancy to 1. */
    if (previous === null) sampler.reset(cumulative, occupancy);
    else sampler.update(cumulative, occupancy, at);
    if (previous !== null && cumulative > previous) pendingDelta.current += cumulative - previous;
    lastCumulative.current = cumulative;
    var next = sampler.evaluate();
    var idled = next.idle === true;
    var rate = Math.round(next.rate * 10) / 10;
    /* The delta is consumed on every evaluation: the early return below only
       suppresses a redundant setState, it must not strand the accumulated
       delta for the next render to inherit. */
    var delta = pendingDelta.current;
    pendingDelta.current = 0;
    if (previous !== null && rate === lastRate.current && idled === lastIdle.current) return;
    lastRate.current = rate;
    lastIdle.current = idled;
    setSignal({ mult: next.mult, occupancy: occupancy, cumulative: cumulative, rate: rate, delta: delta });
  }, [cumulative, occupancy, sampler]);

  return signal;
}

/* ---------- shared config store ---------- */

/* The settings page and the drawing layer live in different slot scopes, and
   the Host form is not always writable. This store is the one place both read,
   so a control change reaches the particles even before the Host answers. */
var CONFIG = {};

/* The live particle renderer, published for the quick popover.
   The popover is a sibling of the layer rather than a child, so it cannot
   reach the renderer through props; a module-level handle is the least
   invasive way to let its "clear now" button fire the same event the
   automatic pile trigger does. */
var LIVE_RENDERER = { current: null };
var configListeners = new Set();

function readConfig() { return CONFIG; }

function publishConfig(patch) {
  var next = Object.assign({}, CONFIG, patch);
  CONFIG = next;
  configListeners.forEach(function (listener) { listener(); });
}

/* Drop optimistic values that the Host refused, so controls fall back to the
   last persisted snapshot instead of showing a value the Host never accepted. */
function revertConfig(keys) {
  var next = Object.assign({}, CONFIG);
  var changed = false;
  for (var i = 0; i < keys.length; i++) {
    if (Object.prototype.hasOwnProperty.call(next, keys[i])) {
      delete next[keys[i]];
      changed = true;
    }
  }
  if (!changed) return;
  CONFIG = next;
  configListeners.forEach(function (listener) { listener(); });
}

function isFormWritable(form) {
  if (!form || typeof form.getSnapshot !== "function") return false;
  var snapshot = form.getSnapshot();
  return !!(snapshot && snapshot.status === "ready" && snapshot.writable === true);
}

function subscribeConfig(listener) {
  configListeners.add(listener);
  return function () { configListeners.delete(listener); };
}

function useLocalConfig() {
  return React.useSyncExternalStore(subscribeConfig, readConfig, readConfig);
}

/* Test hook: the config store lives in this module's closure, so a headless
   harness has no way to drive it the way the UI does. Exposing it under a
   clearly-named global keeps the verification honest (it exercises the same
   publish path the controls use) without adding a production API. */
if (typeof window !== "undefined") {
  window.__dshFourSeasonsStore = {
    publish: publishConfig,
    read: readConfig
  };
}

/* ---------- cross-scope signal bridge ---------- */

/* 'shell.overlay' lives in root scope and cannot call useProjection; the
   session-scope dock publishes token-derived values here instead. */
var SIGNAL = { mult: 1, occupancy: 0, cumulative: 0, rate: 0, delta: 0 };
var signalListeners = new Set();

function readSignal() { return SIGNAL; }

function publishSignal(next) {
  SIGNAL = next;
  signalListeners.forEach(function (listener) { listener(); });
}

function subscribeSignal(listener) {
  signalListeners.add(listener);
  return function () { signalListeners.delete(listener); };
}

function useSignal() {
  return React.useSyncExternalStore(subscribeSignal, readSignal, readSignal);
}

function useSignalPublish(signal) {
  React.useEffect(function () {
    publishSignal(signal);
    return function () {
      if (SIGNAL === signal) publishSignal({ mult: 1, occupancy: 0, cumulative: 0, rate: 0, delta: 0 });
    };
  }, [signal.mult, signal.occupancy, signal.rate, signal.delta]);
}

/* ---------- typing detection ---------- */

function useTypingSignal(onType) {
  React.useEffect(function () {
    var handler = function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      if (!target.closest("[data-composer-input], [data-composer-card], [contenteditable], textarea, input")) return;
      onType();
    };
    document.addEventListener("keydown", handler, true);
    return function () { document.removeEventListener("keydown", handler, true); };
  }, [onType]);
}

/* ---------- the fullscreen layer ---------- */

function FourSeasonsLayer(props) {
  var snapshot = useConfigSnapshot(props.configForm);
  var remote = (snapshot && snapshot.status === "ready" ? snapshot.value : null) || {};
  var localConfig = useLocalConfig();
  /* Local edits win over the Host value so the effect reacts immediately. */
  var config = engine.normalizeConfig(Object.assign({}, engine.DEFAULTS, remote, localConfig));
  var dark = useDarkTheme();
  var reduced = useReducedMotion(config.reducedMotion);
  var hostRef = React.useRef(null);
  var canvasRef = React.useRef(null);
  var rendererRef = React.useRef(null);
  var tokenSignal = useSignal();

  var getTextTarget = React.useCallback(function () {
    return document.querySelector("[data-conversation-content]") || document.querySelector("main");
  }, []);


  /* The canvas is always mounted: there is no master switch any more, so the
     renderer only has to be rebuilt when reduced-motion changes. */
  React.useEffect(function () {
    var canvas = canvasRef.current;
    if (!canvas) return undefined;
    var renderer = engine.createRenderer({
      canvas: canvas,
      getConfig: function () { return configRef.current; },
      getTextTarget: getTextTarget
    });
    rendererRef.current = renderer;
    LIVE_RENDERER.current = renderer;
    renderer.setDark(document.body.hasAttribute("data-ds-dark-theme"));
    renderer.setReduced(reduced);
    renderer.start();
    var onResize = function () { renderer.resize(); };
    window.addEventListener("resize", onResize);
    /* The host div is pointer-events:none so the effect never eats clicks, so
       the sweep has to be observed on window and converted to canvas space.
       The canvas rect is cached: it is fixed to the viewport, so reading it on
       every pointermove would force a layout read on the hottest input path in
       the app. It is refreshed on resize, scroll and visibility change. */
    var canvasRect = canvas.getBoundingClientRect();
    var measureCanvas = function () { canvasRect = canvas.getBoundingClientRect(); };
    var onPointerMove = function (event) {
      renderer.setPointer(event.clientX - canvasRect.left, event.clientY - canvasRect.top, true);
    };
    var onPointerLeave = function () { renderer.setPointer(0, 0, false); };
    /* `pointerleave` is not dispatched to window, so the reliable "pointer left
       the document" signal is pointerout with an empty relatedTarget. */
    var onPointerOut = function (event) {
      if (!event.relatedTarget) onPointerLeave();
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerout", onPointerOut, { passive: true });
    window.addEventListener("pointercancel", onPointerLeave, { passive: true });
    window.addEventListener("blur", onPointerLeave);
    window.addEventListener("scroll", measureCanvas, { passive: true, capture: true });
    window.addEventListener("resize", measureCanvas);
    var onVisibility = function () {
      if (document.hidden) {
        renderer.stop();
        onPointerLeave();
      } else {
        measureCanvas();
        renderer.start();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return function () {
      window.removeEventListener("resize", measureCanvas);
      window.removeEventListener("scroll", measureCanvas, { capture: true });
      window.removeEventListener("blur", onPointerLeave);
      window.removeEventListener("pointercancel", onPointerLeave, { passive: true });
      window.removeEventListener("pointerout", onPointerOut, { passive: true });
      window.removeEventListener("pointermove", onPointerMove, { passive: true });
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      renderer.stop();
      rendererRef.current = null;
      if (LIVE_RENDERER.current === renderer) LIVE_RENDERER.current = null;
    };
  }, [reduced]);

  var configRef = React.useRef(config);
  configRef.current = config;

  /* A season switch changes which sprites are drawn, so the renderer must be
     told even when every other field stayed put. The dependency list covers the
     per-season block too: any season's knob can change the active picture. */
  React.useEffect(function () {
    if (rendererRef.current) rendererRef.current.setConfig(config);
  }, [config.season, config.scope, config.overlayPolicy, config.reducedMotion,
      config.springDensity, config.summerDensity, config.autumnDensity, config.winterDensity,
      config.springSize, config.summerSize, config.autumnSize, config.winterSize,
      config.springSpeed, config.summerSpeed, config.autumnSpeed, config.winterSpeed,
      config.springOpacity, config.summerOpacity, config.autumnOpacity, config.winterOpacity,
      config.springSway, config.summerSway, config.autumnSway, config.winterSway,
      config.springPileSpeed, config.summerPileSpeed, config.autumnPileSpeed, config.winterPileSpeed,
      config.springClearAt, config.summerClearAt, config.autumnClearAt, config.winterClearAt,
      config.springActorSpeed, config.summerActorSpeed, config.autumnActorSpeed, config.winterActorSpeed,
      config.springAccumulation, config.summerAccumulation, config.autumnAccumulation, config.winterAccumulation,
      config.springTypingEffect, config.summerTypingEffect, config.autumnTypingEffect, config.winterTypingEffect,
      config.springFarPercent, config.summerFarPercent, config.autumnFarPercent, config.winterFarPercent,
      config.springMidPercent, config.summerMidPercent, config.autumnMidPercent, config.winterMidPercent,
      config.springMaxParticles, config.summerMaxParticles, config.autumnMaxParticles, config.winterMaxParticles,
      config.springDrawBudget, config.summerDrawBudget, config.autumnDrawBudget, config.winterDrawBudget,
      config.springDegradeFps, config.summerDegradeFps, config.autumnDegradeFps, config.winterDegradeFps,
      config.safeStrength]);

  React.useEffect(function () {
    if (rendererRef.current) rendererRef.current.setDark(dark);
  }, [dark]);

  React.useEffect(function () {
    if (rendererRef.current) rendererRef.current.setReduced(reduced);
  }, [reduced]);

  /* The token-flow multiplier is a mood signal, not a density: per-season density
     is applied inside the renderer, so this only feeds the flow multiplier. */
  React.useEffect(function () {
    var renderer = rendererRef.current;
    if (!renderer) return;
    renderer.setMultiplier(tokenSignal.mult);
  }, [tokenSignal]);

  /* A keystroke sheds flakes along the composer's whole top edge, which is what
     makes them read as falling off the input rather than bursting from it. */
  useTypingSignal(React.useCallback(function () {
    var renderer = rendererRef.current;
    if (!renderer) return;
    var card = document.querySelector("[data-composer-card]")
      || document.querySelector("[data-composer-seat]")
      || document.querySelector("[data-composer-input]");
    var rect = card && card.getBoundingClientRect();
    var left = rect && rect.width > 8 ? rect.left : window.innerWidth * 0.25;
    var right = rect && rect.width > 8 ? rect.right : window.innerWidth * 0.75;
    var topY = rect && rect.height > 8 ? rect.top : window.innerHeight * 0.8;
    renderer.splash(left, right, topY);
  }, []));

  var zIndex = config.overlayPolicy === "below" ? 900 : 1200;
  return h("div", {
    ref: hostRef,
    "data-dsh-four-seasons": "",
    style: {
      position: "fixed",
      inset: 0,
      zIndex: zIndex,
      pointerEvents: "none",
      overflow: "hidden",
      contain: "strict"
    }
  }, h("canvas", { ref: canvasRef, style: { position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" } }));
}

function FourSeasonsPortal(props) {
  var [host, setHost] = React.useState(null);
  React.useEffect(function () {
    var node = document.getElementById(OVERLAY_ID);
    if (!node) {
      node = document.createElement("div");
      node.id = OVERLAY_ID;
      document.body.appendChild(node);
    }
    setHost(node);
    return function () {
      var existing = document.getElementById(OVERLAY_ID);
      if (existing) existing.remove();
    };
  }, []);
  if (!host) return null;
  return ReactDOM.createPortal(h(FourSeasonsLayer, { configForm: props.configForm }), host);
}

/* Session-scope dock entry: the only place with useProjection. It renders
   nothing; it publishes the token signal into the module store above. */
function TokenBridge(props) {
  var signal = useTokenSignal(props.useProjection);
  useSignalPublish(signal);
  return null;
}

/* The settings page and its field copy live in their own modules; the build
   inlines them where this import stands (see scripts/build-client.mjs). */
import settingsUi from "./settings-ui.js";
function useConfigForm(props) {
  var injected = props.configForm;
  var form = injected || (props.ctx && props.ctx.configForms ? props.ctx.configForms.get(ENTRY) : null);
  return form || null;
}

function FourSeasonsConfig(props) {
  var form = useConfigForm(props);
  var snapshot = useConfigSnapshot(form);
  var ready = !!(snapshot && snapshot.status === "ready" && snapshot.value);
  var writable = ready && snapshot.writable === true;
  var remote = ready ? snapshot.value : {};
  var local = useLocalConfig();
  var timers = React.useRef({});
  var sequences = React.useRef({});
  var mounted = React.useRef(true);
  var live = React.useRef({ form: form, writable: writable, notify: function () {} });
  live.current.form = form;
  live.current.writable = writable;
  var [writeError, setWriteError] = React.useState("");
  live.current.notify = function (message) {
    if (mounted.current) setWriteError(message);
  };
  var value = Object.assign({}, engine.DEFAULTS, remote, local);

  var commit = function (key, next, seq) {
    var targetForm = live.current.form;
    if (!targetForm) return;
    var result;
    try {
      result = targetForm.mutate([{ op: "set", path: [key], value: next }]);
    } catch (error) {
      result = Promise.reject(error);
    }
    Promise.resolve(result).then(function (accepted) {
      if (sequences.current[key] !== seq) return;
      var latest = targetForm.getSnapshot ? targetForm.getSnapshot() : null;
      if (accepted) {
        /* The mirror already folds an accepted write in before mutate()
           resolves. Drop the optimistic copy so later remote changes are
           visible and a failed follow-up falls back to this accepted value. */
        if (latest && latest.status === "ready" && latest.value && latest.value[key] === next) revertConfig([key]);
        live.current.notify("");
        return;
      }
      revertConfig([key]);
      live.current.notify("宿主拒绝了这次修改，已恢复为宿主当前值。");
    }, function () {
      if (sequences.current[key] !== seq) return;
      revertConfig([key]);
      live.current.notify("无法写入宿主配置，已恢复为宿主当前值。");
    });
  };

  var onChange = function (key, next) {
    var seq = (sequences.current[key] || 0) + 1;
    sequences.current[key] = seq;
    publishConfig({ [key]: next });
    if (!live.current.writable) return;
    if (timers.current[key]) clearTimeout(timers.current[key]);
    timers.current[key] = 0;
    var immediate = typeof next === "boolean" || typeof next === "string";
    var write = function () {
      timers.current[key] = 0;
      commit(key, next, seq);
    };
    if (immediate) { write(); return; }
    timers.current[key] = setTimeout(write, 250);
  };
  React.useEffect(function () { mounted.current = true; return function () {
    mounted.current = false;
    /* Leaving the settings page is not a cancel: flush the final slider
       value instead of silently dropping the last 250ms of edits. */
    Object.keys(timers.current).forEach(function (key) {
      if (!timers.current[key]) return;
      clearTimeout(timers.current[key]);
      timers.current[key] = 0;
      if (!live.current.writable) return;
      var next = CONFIG[key];
      if (next !== undefined && sequences.current[key]) commit(key, next, sequences.current[key]);
    });
  }; }, []);
  var notice = null;
  if (!writable) {
    notice = ready
      ? "宿主配置当前为只读，下面的调整只在本次会话内生效。"
      : "宿主配置暂不可用，下面的调整只在本次会话内生效。";
  } else if (writeError) {
    notice = writeError;
  }
  return h("div", null,
    h(Header, null),
    notice ? h("div", { style: { margin: "0 0 12px", fontSize: 12, lineHeight: 1.5, color: writeError && writable ? colors.error : colors.tertiary } },
      notice) : null,
    h(ConfigSections, { value: value, onChange: onChange }));
}

/* The page header is a title only. The master switch used to live up here, but
   a toggle in the page chrome reads as "this page is on", not "the effect is
   on", and it was the only global control that was not in 基础 with its peers. */
function Header() {
  return h("div", { style: { padding: "2px 0 14px" } },
    h("div", { style: { fontSize: 16, fontWeight: 600, lineHeight: 1.5, color: colors.primary } }, DISPLAY_NAME),
    h("div", { style: { marginTop: "2px", fontSize: type.hint, lineHeight: 1.55, color: colors.secondary } },
      "让粒子与页面配色随季节变化；每一季都可以单独调整。"));
}
/* ---------- composer quick entry ---------- */

/* The popover is a compact version of the settings page, so it follows the same
   rules twice over: every colour is a --dsw-* token (the previous version
   hard-coded a dark/light background and a rgba shadow), and the controls are the
   same ones the page uses. Hover and focus cannot be expressed in inline styles,
   so the small stylesheet below carries them, scoped under .dsh-fs. */
var POP_CSS = [
  ".dsh-fs-icon{display:flex;align-items:center;justify-content:center;width:26px;height:26px;",
  "border-radius:8px;cursor:pointer;font-size:14px;line-height:1;border:none;background:transparent;",
  "color:var(--dsw-alias-label-primary);opacity:.7;transition:opacity .15s,background .15s}",
  ".dsh-fs-icon:hover{background:var(--dsw-alias-interactive-bg-hover);opacity:1}",
  ".dsh-fs-icon[data-open='true']{background:var(--dsw-alias-state-business-primary);",
  "color:var(--dsw-alias-label-primary-foreground);opacity:1}",
  ".dsh-fs-icon:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}",
  /* The card is painted with the season's own surfaces: --dsh-fs-bg and friends
     are set inline from the seasonal palette in SEASONAL_TOKENS, so the panel
     visibly shifts colour with the season instead of always being the neutral
     overlay. Text/border stay on Host tokens (they already follow the theme). */
  ".dsh-fs-card{position:absolute;bottom:calc(100% + 10px);left:50%;transform:translateX(-50%);",
  "width:296px;padding:12px 14px 10px;border-radius:14px;",
  "background:var(--dsh-fs-bg,var(--dsw-alias-bg-overlay));",
  "border:0.5px solid var(--dsh-fs-border,var(--dsw-alias-border-l2));",
  "box-shadow:var(--dsw-elevation-soft);pointer-events:auto;z-index:1300;color:var(--dsw-alias-label-primary)}",
  ".dsh-fs-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}",
  ".dsh-fs-title{font-size:14px;font-weight:600;letter-spacing:.01em}",
  ".dsh-fs-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:0 0 4px}",
  ".dsh-fs-cell{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 0 5px;",
  "border-radius:9px;cursor:pointer;border:1px solid transparent;background:transparent;",
  "color:var(--dsw-alias-label-secondary);font:inherit;font-size:15px;line-height:1;transition:background .12s}",
  ".dsh-fs-cell:hover{background:var(--dsh-fs-hover,var(--dsw-alias-interactive-bg-hover))}",
  ".dsh-fs-cell[data-active='true']{border-color:var(--dsw-alias-state-business-primary);",
  "background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 12%,transparent);",
  "color:var(--dsw-alias-label-primary)}",
  ".dsh-fs-cell span.dsh-fs-cell-label{font-size:10px;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}",
  /* The Host owns the three appearance preferences; this compact bar mirrors
     its light / dark / system labels directly under the season picker. */
  ".dsh-fs-appearance{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px;padding:3px;margin:9px 0 1px;",
  "border-radius:10px;background:var(--dsh-fs-hover,var(--dsw-alias-interactive-bg-hover))}",
  ".dsh-fs-appearance button{display:flex;align-items:center;justify-content:center;gap:4px;min-width:0;height:28px;",
  "padding:0 4px;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);",
  "font:inherit;font-size:11.5px;line-height:1;cursor:pointer;white-space:nowrap}",
  ".dsh-fs-appearance button:hover:not([data-active='true']):not(:disabled){background:var(--dsh-fs-hover,var(--dsw-alias-interactive-bg-hover));",
  "color:var(--dsw-alias-label-primary)}",
  ".dsh-fs-appearance button[data-active='true']{background:var(--dsw-alias-bg-layer-1);",
  "box-shadow:var(--dsw-elevation-soft);color:var(--dsw-alias-label-primary);font-weight:600}",
  ".dsh-fs-appearance button:disabled{opacity:.5;cursor:default}",
  ".dsh-fs-appearance button:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:1px}",
  ".dsh-fs-appearance-glyph{font-size:13px;line-height:1}",
  ".dsh-fs-sep{height:0.5px;margin:7px 0;background:var(--dsh-fs-border,var(--dsw-alias-border-l2))}",
  ".dsh-fs-caption{font-size:10.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;",
  "color:var(--dsw-alias-label-tertiary);margin:0 0 2px}",
  /* Two-up layout: pairs of compact switches/sliders sit side by side. The old
     version was a single 296px column that grew taller than the viewport when
     every section was shown. */
  ".dsh-fs-pair{display:grid;grid-template-columns:1fr 1fr;gap:2px 14px}",
  ".dsh-fs-mini{display:flex;align-items:center;justify-content:space-between;gap:8px;",
  "padding:4px 0;font-size:12px;color:var(--dsw-alias-label-secondary)}",
  ".dsh-fs-mini span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".dsh-fs-field{display:flex;flex-direction:column;gap:1px;padding:4px 0;font-size:11.5px;",
  "color:var(--dsw-alias-label-secondary)}",
  ".dsh-fs-field .dsh-fs-line{display:flex;justify-content:space-between;gap:6px}",
  ".dsh-fs-field .dsh-fs-val{font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary)}",
  ".dsh-fs-field input{width:100%;margin:0;accent-color:var(--dsw-alias-state-business-primary);height:14px}",
  ".dsh-fs-close{border:none;background:transparent;cursor:pointer;color:var(--dsw-alias-label-tertiary);",
  "font-size:14px;line-height:1;padding:2px 4px;border-radius:6px}",
  ".dsh-fs-close:hover{background:var(--dsh-fs-hover,var(--dsw-alias-interactive-bg-hover));color:var(--dsw-alias-label-primary)}",
  ".dsh-fs-foot{margin-top:8px;padding-top:7px;border-top:0.5px solid var(--dsh-fs-border,var(--dsw-alias-border-l2));",
  "font-size:10.5px;color:var(--dsw-alias-label-tertiary);text-align:center}",
  /* Manual clear sits directly above the footer, full width so it is an easy
     target and reads as an action rather than another setting row. */
  ".dsh-fs-action{margin-top:8px;width:100%;padding:6px 10px;border-radius:8px;cursor:pointer;",
  "border:0.5px solid var(--dsw-alias-border-l2);background:transparent;",
  "font:inherit;font-size:11.5px;color:var(--dsw-alias-label-secondary);",
  "display:flex;align-items:center;justify-content:center;gap:5px}",
  ".dsh-fs-action:hover:not(:disabled){background:var(--dsh-fs-hover,var(--dsw-alias-interactive-bg-hover));",
  "color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l3)}",
  ".dsh-fs-action:disabled{opacity:.5;cursor:default}"
].join("");

function PopStyles() {
  return h('style', null, POP_CSS);
}

function PopToggle(props) {
  var disabled = !!props.disabled;
  return h('div', { className: 'dsh-fs-mini', style: { opacity: disabled ? 0.5 : 1 } },
    h('span', null, props.label),
    h('button', {
      type: 'button', role: 'switch', 'aria-checked': props.value ? 'true' : 'false',
      'aria-label': props.label, 'aria-disabled': disabled ? 'true' : 'false', disabled: disabled,
      title: disabled ? '需要先开启纯色背景' : undefined,
      style: {
        position: 'relative', flex: '0 0 auto', width: '34px', height: '18px', padding: '2px',
        border: 0, borderRadius: '999px', cursor: disabled ? 'not-allowed' : 'pointer',
        background: props.value ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l3)',
        transition: 'background 120ms ease'
      },
      onClick: function () { if (disabled) return; props.onChange(!props.value); }
    }, h('span', {
      style: {
        display: 'block', width: '14px', height: '14px', borderRadius: '50%',
        background: props.value ? 'var(--dsw-alias-label-primary-foreground)' : 'var(--dsw-alias-switch-thumb)',
        transform: props.value ? 'translateX(16px)' : 'translateX(0px)', transition: 'transform 120ms ease'
      }
    })));
};

function PopSlider(props) {
  return h('div', { className: 'dsh-fs-field' },
    h('div', { className: 'dsh-fs-line' },
      h('span', null, props.label),
      h('span', { className: 'dsh-fs-val' }, props.text)),
    h('input', {
      type: 'range', min: props.min, max: props.max, step: props.step, value: props.value,
      'aria-label': props.label,
      onChange: function (e) { props.onChange(Number(e.target.value)); }
    }));
};

/* Where the quick-entry card opens.

   While the composer is docked at the bottom of a conversation the card opens
   upward. A new session puts the composer in the middle of the hero, where
   there is not enough room above for the full card (opening upward used to
   push its top past the window edge), so it opens to the right instead.
   There is deliberately no max-height or scrollbar: the card always shows
   all of its controls. `hero` is the Host's phase marker on an ancestor of
   the anchor. */
function quickPopoverLayout(anchorRect, viewportHeight, hero) {
  if (hero) return { side: 'right', top: null };
  var gap = 10;
  var margin = 12;
  var above = anchorRect.top - gap - margin;
  var below = viewportHeight - anchorRect.bottom - gap - margin;
  return { side: above >= below ? 'above' : 'below', top: null };
}

/* Viewport-level top edge for a card opening to the right: centred on the
   anchor, clamped to a 12px viewport margin so a short window cannot clip it.
   The caller turns this into the inline `top` of the card's positioned
   ancestor by subtracting the anchor's top. */
function quickPopoverRightTop(anchorRect, viewportHeight, cardHeight) {
  var margin = 12;
  var centre = anchorRect.top + (anchorRect.bottom - anchorRect.top) / 2;
  var top = centre - cardHeight / 2;
  var lowest = viewportHeight - margin - cardHeight;
  if (lowest < margin) return margin;
  return Math.round(Math.max(margin, Math.min(top, lowest)));
}

function ComposerQuickEntry(props) {
  var form = useConfigForm(props);
  var snapshot = useConfigSnapshot(form);
  var local = useLocalConfig();
  var appearance = useHostAppearance();
  var remote = (snapshot && snapshot.status === 'ready' ? snapshot.value : null) || {};
  var config = engine.normalizeConfig(Object.assign({}, engine.DEFAULTS, remote, local));
  var [open, setOpen] = React.useState(false);
  /* null until the open popover has been measured; the CSS default (above)
     applies for that first render, and the layout effect settles the side
     before the browser paints. */
  var [popoverLayout, setPopoverLayout] = React.useState(null);
  /* Disabled while an actor is already crossing the floor: a second clear has
     nothing left to clear, and the engine refuses it anyway. */
  var [clearing, setClearing] = React.useState(false);
  React.useEffect(function () {
    if (!clearing) return undefined;
    var timer = setTimeout(function () { setClearing(false); }, 2600);
    return function () { clearTimeout(timer); };
  }, [clearing]);
  var rootRef = React.useRef(null);
  var cardRef = React.useRef(null);
  var writeSeq = React.useRef({});

  /* This effect MUST be declared before the conditional return: hooks cannot be
     skipped between renders. Returning early first dropped this hook when the
     entry was hidden, React threw "Rendered fewer hooks than expected" and
     blanked the slot, so re-enabling the quick entry never brought it back. */
  React.useEffect(function () {
    if (!open) return undefined;
    var onDoc = function (e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc, true);
    return function () { document.removeEventListener('mousedown', onDoc, true); };
  }, [open]);
  /* The anchor moves when the window resizes or when the page (or a scroll
     container) scrolls, so re-measure on both. The measurement happens in a
     layout effect: on a click-open that is before paint, so the card never
     flashes at the overflowing position. */
  var placePopover = React.useCallback(function () {
    var anchor = rootRef.current;
    if (!anchor) return;
    var rect = anchor.getBoundingClientRect();
    var hero = typeof anchor.closest === 'function'
      && !!anchor.closest('[data-phase="hero"], [data-content-phase="hero"]');
    var next = quickPopoverLayout(rect, window.innerHeight, hero);
    if (next.side === 'right' && cardRef.current) {
      var cardRect = cardRef.current.getBoundingClientRect();
      if (cardRect.height > 0) {
        next.top = quickPopoverRightTop(rect, window.innerHeight, cardRect.height) - rect.top;
      }
    }
    setPopoverLayout(function (previous) {
      if (previous && previous.side === next.side && previous.top === next.top) return previous;
      return next;
    });
  }, []);
  React.useLayoutEffect(function () {
    if (!open) return undefined;
    placePopover();
    window.addEventListener('resize', placePopover);
    window.addEventListener('scroll', placePopover, true);
    return function () {
      window.removeEventListener('resize', placePopover);
      window.removeEventListener('scroll', placePopover, true);
    };
  }, [open, placePopover]);
  /* The entry is always rendered. It used to be switchable, but it is the only
     way to change season without opening Settings, so hiding it only ever cost
     the user a step; the setting is kept in the schema for older configs and
     ignored on purpose. */

  var write = function (key, next) {
    var seq = (writeSeq.current[key] || 0) + 1;
    writeSeq.current[key] = seq;
    publishConfig({ [key]: next });
    if (!isFormWritable(form)) return;
    var result;
    try {
      result = form.mutate([{ op: 'set', path: [key], value: next }]);
    } catch (error) {
      result = Promise.reject(error);
    }
    Promise.resolve(result).then(function (accepted) {
      if (writeSeq.current[key] !== seq) return;
      if (!accepted) {
        revertConfig([key]);
        return;
      }
      var latest = form.getSnapshot ? form.getSnapshot() : null;
      if (latest && latest.status === 'ready' && latest.value && latest.value[key] === next) revertConfig([key]);
    }, function () {
      if (writeSeq.current[key] !== seq) return;
      revertConfig([key]);
    });
  };

  /* The season this panel is about: the running season when the user is on
     "跟随季节", or the pinned one. The panel takes its colour from that season's
     palette, so the popover reads as part of the seasonal skin rather than a
     fixed neutral card. */
  var seasonKey = resolveSeasonKey(config);
  var isConcreteSeason = SEASON_META.filter(function (m) { return m.key === seasonKey; }).length > 0;
  var noun = SEASON_NOUN[seasonKey] || '粒子';
  var tokens = SEASONAL_TOKENS[seasonKey];
  var dark = appearance.colorScheme ? appearance.colorScheme === 'dark' : document.body.hasAttribute('data-ds-dark-theme');
  var s = tokens ? (dark ? tokens.dark : tokens.light) : null;
  var panelVars = s ? {
    '--dsh-fs-bg': s['--dsw-alias-bg-base'],
    '--dsh-fs-border': s['--dsw-alias-border-l1'],
    '--dsh-fs-hover': 'color-mix(in srgb, ' + s['--dsw-alias-bg-base'] + ' 82%, ' + s['--dsw-alias-brand-primary'] + ' 18%)'
  } : {};

  var slider = function (suffix, min, max, step, unit) {
    if (!isConcreteSeason) return null;
    var key = seasonKey + suffix;
    var value = config[key];
    return PopSlider({
      label: (SEASON_FIELD_LABEL[suffix] ? SEASON_FIELD_LABEL[suffix](noun) : suffix),
      text: (Math.round(value * 100) / 100) + (unit || ''),
      value: value, min: min, max: max, step: step,
      onChange: function (v) { write(key, v); }
    });
  };

  var side = popoverLayout ? popoverLayout.side : 'above';
  var cardStyle = Object.assign({}, panelVars);
  if (side === 'right') {
    cardStyle.left = 'calc(100% + 10px)';
    cardStyle.bottom = 'auto';
    if (popoverLayout && typeof popoverLayout.top === 'number') {
      cardStyle.top = popoverLayout.top + 'px';
      cardStyle.transform = 'none';
    } else {
      /* Before the first measurement, centre vertically on the button; the
         layout effect replaces this with the clamped top before paint. */
      cardStyle.top = '50%';
      cardStyle.transform = 'translateY(-50%)';
    }
  } else if (side === 'below') {
    cardStyle.top = 'calc(100% + 10px)';
    cardStyle.bottom = 'auto';
  } else {
    cardStyle.top = 'auto';
    cardStyle.bottom = 'calc(100% + 10px)';
  }

  return h('div', { ref: rootRef, style: { position: 'relative', display: 'inline-flex' } },
    h(PopStyles, null),
    h('button', {
      type: 'button', title: DISPLAY_NAME + '特效', 'aria-label': DISPLAY_NAME + '特效设置',
      'aria-expanded': open ? 'true' : 'false',
      onClick: function () { setOpen(!open); },
      className: 'dsh-fs-icon', 'data-open': open ? 'true' : 'false'
    }, SEASON_GLYPH[seasonKey] || '\u274B'),
    open ? h('div', { className: 'dsh-fs-card', ref: cardRef, 'data-placement': side, style: cardStyle },
      h('div', { className: 'dsh-fs-head' },
        h('span', { className: 'dsh-fs-title' }, DISPLAY_NAME),
        h('button', {
          type: 'button', className: 'dsh-fs-close', 'aria-label': '关闭',
          onClick: function () { setOpen(false); },
        }, '\u2715')),
      /* Season picker: five equal cells, active one outlined in the accent.
         The "自动" cell shows the RESOLVED season glyph (the one the effect is
         actually drawing), not a generic placeholder: on "auto" the icon should
         say which season you are currently in. */
      h('div', { className: 'dsh-fs-grid' }, SEASON_ORDER.map(function (key) {
        var active = config.season === key;
        return h('button', {
          key: key, type: 'button', className: 'dsh-fs-cell', 'data-active': active ? 'true' : 'false',
          'aria-pressed': active ? 'true' : 'false',
          onClick: function () { write('season', key); },
        },
          h('span', { style: { fontSize: '16px', lineHeight: 1 } },
            key === 'auto' ? (SEASON_GLYPH[seasonKey] || '\u274B') : (SEASON_GLYPH[key] || '\u274B')),
          h('span', { className: 'dsh-fs-cell-label' }, key === 'auto' ? '自动' : (SEASON_LABELS[key] || key)));
      })),
      /* Same three preferences as DSH's own Appearance row, written through
         the same theme service so both controls always show the same value. */
      h('div', {
        className: 'dsh-fs-appearance', role: 'group',
        'aria-label': '页面外观（与 DSH 自带设置同步）'
      }, HOST_APPEARANCE_META.map(function (option) {
        var active = appearance.preference === option.key;
        return h('button', {
          key: option.key, type: 'button',
          'data-active': active ? 'true' : 'false',
          'aria-pressed': active ? 'true' : 'false',
          title: '切换为' + option.label,
          disabled: !appearance.available,
          onClick: function () { setHostAppearance(option.key); }
        },
          h('span', { className: 'dsh-fs-appearance-glyph', 'aria-hidden': 'true' }, option.glyph),
          option.label);
      })),
      h('div', { className: 'dsh-fs-sep' }),
      /* Only the two skin switches. The effect has no master toggle here either:
         turning the season's particle count to 0 is the off switch, and a second
         switch that silently overrode it made the sliders below lie. */
      h('div', { className: 'dsh-fs-caption' }, '背景配置'),
      h('div', { className: 'dsh-fs-pair' },
        /* Both switches read the engine's single spec, so this popover and the
           settings page cannot drift apart again. The canvas is a way of
           drawing the skin, so it stays inert while the skin is off. */
        PopToggle({
          label: '纯色背景',
          value: engine.switchIsOn('skin', config),
          onChange: function (v) { write('skin', engine.switchValue('skin', v)); }
        }),
        PopToggle({
          label: '画布背景',
          value: engine.switchIsOn('skinStyle', config),
          disabled: !engine.switchIsOn('skin', config),
          onChange: function (v) { write('skinStyle', engine.switchValue('skinStyle', v)); }
        })),
      /* The active season's sliders. Only the four that matter most at a glance;
         the full set lives in the settings page. */
      isConcreteSeason ? h('div', null,
        h('div', { className: 'dsh-fs-sep' }),
        h('div', { className: 'dsh-fs-caption' }, SEASON_LABELS[seasonKey] + '季 · ' + noun),
        h('div', { className: 'dsh-fs-pair' },
          slider('Density', 0.1, 2.5, 0.1, '\u00D7'),
          slider('Size', 0.4, 2.2, 0.05, '\u00D7')),
        h('div', { className: 'dsh-fs-pair' },
          slider('Speed', 0.3, 3, 0.1, '\u00D7'),
          slider('Opacity', 0.1, 1.6, 0.05, '\u00D7')),
        /* Skin strength and typing splash share one row: both are whole-season
           knobs that are not about how the particles move, and a lone slider in
           a two-column grid left the right half empty. Pairing them keeps every
           row in this panel filled. */
        h('div', { className: 'dsh-fs-pair' },
          slider('SkinOpacity', 0, 100, 1, '%'),
          /* Typing splash, bound to the season on screen. A slider rather than a
             switch: its left end is "no splash" and its right end is the full
             burst, so the same control answers both "is it on" and "how much".
             The count, the bounds and the old-boolean migration all live in the
             engine (splashAmount / SPLASH_MAX), so this control and the settings
             page cannot disagree about what the ends mean. Per season on purpose:
             turning the splash off for snow must not silence cherry petals. */
          PopSlider({
            label: '打字时溅出',
            text: (function () {
              var n = engine.splashAmount(seasonKey, config);
              return n === 0 ? '关闭' : n + ' 片';
            })(),
            value: engine.splashAmount(seasonKey, config),
            min: 0, max: engine.SPLASH_MAX, step: 1,
            onChange: function (v) { write(seasonKey + 'TypingEffect', v); }
          }))) : null,
      /* Manual clear. The automatic trigger only fires once the floor has
         filled up, so a user who wants a clean slate right now had no way to
         ask for it. This runs the season's own clearing actor, so a manual
         clear looks identical to an automatic one. */
      h('button', {
        type: 'button', className: 'dsh-fs-action', disabled: clearing,
        title: '让本季的清理角色出场，把地上的堆积清掉',
        onClick: function () {
          var live = LIVE_RENDERER.current;
          if (!live || typeof live.clearNow !== 'function') return;
          setClearing(live.clearNow());
        }
      /* Summer has no drift to clear: its "pile" is resting fireflies, and the
         actor shooshes them away. Saying "清理夏萤堆积" described a pile that
         does not exist, so that season gets its own verb. */
      }, '\u2728 ' + (seasonKey === 'summer'
        ? '赶走' + SEASON_NOUN[seasonKey]
        : '清理' + SEASON_NOUN[seasonKey] + '堆积')),
      h('div', { className: 'dsh-fs-foot' }, '完整设置见「设置 → ' + DISPLAY_NAME + '」')
    ) : null
  );
}

/* ---------- module ---------- */

var inject = ["slots", "locale", "configForms", "theme"];

/* Latest palette layer state, read by the settings page. Kept as a module value
   rather than a DOM query: with the official theme API there is nothing in the
   document to inspect — the Host composes the snapshot itself. */
var themeLayerState = { active: false, season: "", mode: "", count: 0 };

/* Drives the seasonal token layer.

   One layer per source id: calling overrideTokens again with the same source
   replaces its whole layer, which is exactly the "season changed" case. The
   disposer returned here removes whatever layer this plugin currently owns, so
   disabling the skin or uninstalling the plugin restores the Host palette.

   Season and strength come from the shared config store, so the settings page
   and the composer entry both feed it without the Host round-trip. */

/* Canvas mode keeps every host color token a color. The artwork travels in a
   private CSS variable and is attached as a background *image* to host
   surfaces that already paint with --dsw-alias-bg-base. Host tokens such as
   --dsw-alias-bg-base are also consumed as background-color, color-mix()
   inputs and gradient stops; putting a url() in them breaks those declarations
   at computed-value time. */
var ARTWORK_TOKEN = "--dsh-four-seasons-artwork";
/* The artwork's painted geometry, published per tagged surface by
   paintArtworkGeometry(). See that function for why the image is no longer
   `background-attachment: fixed`. */
var ARTWORK_SIZE_TOKEN = "--dsh-four-seasons-art-size";
var ARTWORK_POS_TOKEN = "--dsh-four-seasons-art-position";
var ARTWORK_ATTR = "data-dsh-four-seasons-art";
/* The sidebar's scroll fade is identified by the tail of its CSS-module class
   name: the Host ships no data attribute for it, and the name has been stable
   across the 0.2.x and 0.3.x builds this plugin supports. */
var FADE_SELECTOR = "[class*=\"scrollFade\"]";
var ARTWORK_CSS = [
  "[" + ARTWORK_ATTR + "]{",
  "background-image:var(" + ARTWORK_TOKEN + ") !important;",
  /* A fixed attachment is resolved against the nearest ancestor that is a
     containing block for fixed descendants, not against the viewport. The
     composer seat carries `will-change: transform` and the sidebar column is
     transformed while animating, so those surfaces resolved the artwork
     against themselves and drew a differently-scaled copy of it — the seam
     between the transcript column, the composer band and the sidebar. Each
     tagged surface now gets the viewport-sized image explicitly positioned so
     that it lines up with every other one. */
  "background-attachment:scroll !important;",
  "background-size:var(" + ARTWORK_SIZE_TOKEN + ",cover) !important;",
  "background-position:var(" + ARTWORK_POS_TOKEN + ",center) !important;",
  "background-repeat:no-repeat !important;",
  "}",
  /* The composer seat is the one surface that must NOT paint the artwork on
     itself. The Host gives it a gradient from transparent to opaque
     --dsw-alias-bg-base over its top 36px so the transcript fades out under
     the input card. Painting an opaque picture on the element replaced that
     fade with a hard cut, which read as a rectangle of background pasted onto
     the page. The picture therefore moves to a pseudo-element that carries the
     same fade as a mask: identical continuity with the column behind, and the
     transcript still dissolves instead of being clipped. */
  "[" + ARTWORK_ATTR + "=\"composer\"]{",
  "background-image:none !important;",
  "}",
  "[" + ARTWORK_ATTR + "=\"composer\"]::after{",
  "content:\"\";",
  "position:absolute;",
  "inset:0;",
  /* Behind the seat's own content, but inside the seat's stacking context:
     the seat sets `will-change: transform`, so -1 cannot escape to the page. */
  "z-index:-1;",
  "pointer-events:none;",
  "background-image:var(" + ARTWORK_TOKEN + ") !important;",
  "background-attachment:scroll !important;",
  "background-size:var(" + ARTWORK_SIZE_TOKEN + ",cover) !important;",
  "background-position:var(" + ARTWORK_POS_TOKEN + ",center) !important;",
  "background-repeat:no-repeat !important;",
  "mask-image:linear-gradient(to bottom, transparent 0px, #000 36px);",
  "-webkit-mask-image:linear-gradient(to bottom, transparent 0px, #000 36px);",
  "}",
  /* Windows only: the title bar is the frame's own padding plus a ::before
     strip, so neither the tagged background nor a child element can cover it.
     Only the background properties are overridden — content, position, inset,
     height and -webkit-app-region:drag belong to the Host. */
  "[data-windows-titlebar] [" + ARTWORK_ATTR + "=\"frame\"]::before{",
  "background-image:var(" + ARTWORK_TOKEN + ") !important;",
  "background-attachment:scroll !important;",
  "background-size:var(" + ARTWORK_SIZE_TOKEN + ",cover) !important;",
  "background-position:var(" + ARTWORK_POS_TOKEN + ",center) !important;",
  "background-repeat:no-repeat !important;",
  "}",
  /* The plugin manager's sticky top bar paints its fill with a ::before strip
     (`[data-plugin-bar]::before { background: var(--dsw-alias-bg-base) }`).
     There is no element to tag for that fill, so the generic base-surface scan
     cannot see it: scrolling the plugin list left the top of the page a flat
     band while the artwork started below it. Tag the bar itself (its own
     background stays none) and paint the same viewport-aligned picture on the
     pseudo-element. Its geometry comes from the bar's own rect, which is the
     pseudo-element's containing block. */
  "[" + ARTWORK_ATTR + "=\"plugin-bar\"]{",
  "background-image:none !important;",
  "}",
  "[" + ARTWORK_ATTR + "=\"plugin-bar\"]::before{",
  "background-image:var(" + ARTWORK_TOKEN + ") !important;",
  "background-attachment:scroll !important;",
  "background-size:var(" + ARTWORK_SIZE_TOKEN + ",cover) !important;",
  "background-position:var(" + ARTWORK_POS_TOKEN + ",center) !important;",
  "background-repeat:no-repeat !important;",
  "}",
  /* The sidebar's scroll list ends with a 24px band that fades to the opaque
     --dsw-specific-sidebar-fill, so the list dissolves under the footer. Over
     artwork that band is a flat strip of a colour the page no longer uses, and
     it ended on a hard horizontal edge — the seam at the bottom of the sidebar.

     Painting the artwork on the band instead made it worse, not better: the
     band sits inside the sidebar, which already paints the same artwork plus
     its translucent tint, so the picture was composited twice and the strip
     came out lighter than the column above it.

     The band is therefore made transparent while canvas mode is on. The
     column's own continuous artwork shows through it, so the strip and the
     column are the same pixels by construction. The cost is that scrolling
     list content now meets the footer with a hard edge instead of dissolving;
     that is a deliberate trade, since a missing cosmetic fade is far less
     noticeable than a bright rectangle across the sidebar.
     The class-name suffix is the only hook the Host offers here; if a future
     build renames it this rule simply stops matching and the strip returns. */
  FADE_SELECTOR + "{",
  "background:none !important;",
  "}"
].join("");

/* Label colours canvas mode has to reinforce. Everything else keeps the tint
   palette untouched, which is why only these three need a second look. */
var CANVAS_LABEL_TOKENS = [
  "--dsw-alias-label-primary",
  "--dsw-alias-label-secondary",
  "--dsw-alias-label-tertiary"
];

/* 0.25 measured: the worst season-pixel pair goes from 3.14:1 to 5.12:1 while
   the labels stay recognisably seasonal rather than collapsing to black. */
function deepenForCanvas(value, mode) {
  var match = /^#([0-9a-f]{6})$/i.exec(value);
  if (!match) return value;
  var digits = match[1];
  var target = mode === "dark" ? 255 : 0;
  var mixed = [0, 2, 4].map(function (i) {
    var channel = parseInt(digits.substr(i, 2), 16);
    return Math.round(channel + (target - channel) * 0.25);
  });
  return "#" + mixed.map(function (v) { return v.toString(16).padStart(2, "0"); }).join("");
}

/* Host neutral bases the seasonal colours are mixed FROM. These are the same
   values design-platform.css assigns to --dsw-alias-bg-base in each palette, so
   strength 0 reproduces the built-in theme exactly and 1 is the full season. */
var NEUTRAL_BASE = {
  light: { "--dsw-alias-bg-base": [255, 255, 255], "--dsw-alias-bg-layer-1": [255, 255, 255], "--dsw-alias-bg-layer-2": [255, 255, 255], "--dsw-specific-sidebar-fill": [247, 247, 248] },
  dark: { "--dsw-alias-bg-base": [11, 11, 15], "--dsw-alias-bg-layer-1": [23, 23, 30], "--dsw-alias-bg-layer-2": [29, 29, 37], "--dsw-specific-sidebar-fill": [16, 16, 21] }
};

/* The artwork value is assigned to a private custom property and consumed
   only as a background-image layer. The leading gradient is the wash that
   keeps text legible; it is tuned by the same contrast measurements as the
   former token-based canvas. Position/size/attachment belong to ARTWORK_CSS,
   not to this image-only value. */
function canvasArtworkValue(season, mode, strength) {
  var uri = skin.canvasSkinUri(season, mode);
  if (!uri) return "";
  /* The veil is what keeps text legible over a picture, so it is tuned by
     measurement, not taste: at 0.30 every season still clears 5:1 on its
     worst-case pixel (the lightest blossom, the brightest maple). Strength
     raises it toward 0.30 rather than lowering it — a weaker skin must not
     make the page harder to read. */
  var alpha = Math.round((0.16 * (1 - strength) + 0.30) * 100) / 100;
  var wash = mode === "dark"
    ? "rgba(9,9,12," + alpha + ")"
    : "rgba(255,255,255," + alpha + ")";
  return "linear-gradient(" + wash + "," + wash + "), url(\"" + uri + "\")";
}

function colorToRgbString(value) {
  var match = /^#([0-9a-f]{6})$/i.exec(String(value || "").trim());
  if (!match) return "";
  var digits = match[1];
  return "rgb(" + parseInt(digits.substr(0, 2), 16) + ", " + parseInt(digits.substr(2, 2), 16) + ", " + parseInt(digits.substr(4, 2), 16) + ")";
}

/* Tag page-sized surfaces inside the app frame that paint the base color as
   their own opaque, image-free background: the frame columns and main panels,
   not inline masks or chips that merely reuse the same color.

   Three surfaces are handled outside that generic rule, because their host
   background is not a plain base fill:
   - the workspace sidebar paints --dsw-specific-sidebar-fill on Windows, and
     on Windows an inner root element covers the column with the same colour;
   - the Windows title bar is the frame's own padding plus a ::before strip;
   - the composer seat paints a sticky bottom gradient over the page.
   Portals and the frame overlay layer are always excluded.

   Cost: the observer no longer watches body style changes. The Host rewrites
   every theme token on body.style during an appearance switch, which used to
   enqueue body once per record and then rescan the whole document for each of
   them. Theme switching needs no JS at all here: --dsh-four-seasons-artwork is
   a {light, dark} pair, so the Host picks the right value by itself. */
function createArtworkSurfaces() {
  var active = false;
  var styleNode = null;
  var observer = null;
  var checked = new WeakSet();
  var pending = new Set();
  var geometryObserver = null;
  var observedGeometry = new Set();
  var timer = 0;
  var dirtyAll = false;

  function targetColor() {
    var value = getComputedStyle(document.body).getPropertyValue("--dsw-alias-bg-base");
    return colorToRgbString(value);
  }

  function currentFrame() {
    var overlay = document.querySelector("[data-shell-overlay]");
    return overlay && overlay.parentElement;
  }

  /* The Host marks the title-bar variant with [data-windows-titlebar] on an
     ancestor of the frame (its CSS reads `[data-windows-titlebar] .frame`), so
     the frame's own ancestor chain is the reliable place to look. */
  function isWindows(frame) {
    if (frame && typeof frame.closest === "function" && frame.closest("[data-windows-titlebar]")) return true;
    return !!(document.documentElement && document.documentElement.hasAttribute("data-windows-titlebar"))
      || !!(document.body && document.body.hasAttribute("data-windows-titlebar"));
  }

  function alphaOf(color) {
    var match = /^rgba?\(([^)]+)\)$/.exec(String(color || "").trim());
    if (!match) return 1;
    var parts = match[1].split(",");
    if (parts.length < 4) return 1;
    var alpha = parseFloat(parts[3]);
    return isFinite(alpha) ? alpha : 1;
  }

  /* The host frame lays its columns out directly. Without relying on its
     hashed CSS-module class, the workspace sidebar is the full-height direct
     child at the frame's left edge that is narrower than half the frame. A
     collapsed sidebar has width 0; a collapsed rail means the center reaches
     the left edge and is wider than half, so neither is mistaken for it. */
  function sidebarColumn(frame) {
    if (!frame) return null;
    var frameRect = frame.getBoundingClientRect();
    if (frameRect.width <= 0 || frameRect.height <= 0) return null;
    var children = frame.children;
    for (var i = 0; i < children.length; i++) {
      var el = children[i];
      if (el.hasAttribute("data-shell-overlay")) continue;
      var rect = el.getBoundingClientRect();
      if (rect.width < 64 || rect.height < frameRect.height * 0.5) continue;
      if (Math.abs(rect.left - frameRect.left) > 2) continue;
      if (rect.width >= frameRect.width * 0.5) continue;
      return el;
    }
    return null;
  }

  /* Inside the sidebar column the Host stacks its own root element, which
     paints --dsw-specific-sidebar-fill on Windows and stays transparent on
     macOS (where the column's glass shows through). That inner root is the
     element that actually covers the column on Windows, so it needs the tag
     too; on macOS tagging it would flatten the vibrancy. */
  function sidebarRoot(sidebar) {
    if (!sidebar) return null;
    var rect = sidebar.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    var kids = sidebar.children;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      var r = el.getBoundingClientRect();
      if (r.width >= rect.width * 0.85 && r.height >= rect.height * 0.85) return el;
    }
    return null;
  }

  /* Windows needs a deeper search than sidebarRoot's direct-children walk.

     The Host wraps the sidebar slot in an anchor with `display: contents` so
     the slot's own box does not take part in layout. That anchor has no layout
     box at all: getBoundingClientRect() reports zero width and height, so
     sidebarRoot's size test fails on it and the walk never reaches the real
     SidebarRoot inside. On macOS that misses nothing visible — the inner root
     paints `background: none` and the column's own artwork shows through — but
     on Windows the inner root paints an opaque --dsw-specific-sidebar-fill and
     covers the column's artwork, which is why the sidebar came out blank.

     So on Windows the search is a full descendant walk for the element that
     both covers the column and is the one actually painting it: opaque, at
     least 85% of the column in both axes, and flush with its top-left corner.
     A non-opaque match is skipped on purpose — tagging it would put the
     artwork behind a surface the column already paints, compositing the
     picture twice. macOS keeps calling sidebarRoot and is unaffected. */
  function sidebarRootWindows(sidebar) {
    if (!sidebar) return null;
    var sr = sidebar.getBoundingClientRect();
    if (sr.width <= 0 || sr.height <= 0) return null;
    /* Reuse an existing tag when the DOM has not been rebuilt, so a resize or
       a scroll does not re-derive the root from scratch. */
    var existing = sidebar.querySelectorAll("[" + ARTWORK_ATTR + "=\"sidebar-root\"]");
    if (existing.length > 0) return existing[0];
    /* Cannot walk children only: the slot anchor is display:contents and has
       no rect, so the real root is one level deeper than the column. */
    var nodes = sidebar.querySelectorAll("*");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.id === OVERLAY_ID || el.hasAttribute("data-shell-overlay")) continue;
      var r = el.getBoundingClientRect();
      if (r.width < sr.width * 0.85 || r.height < sr.height * 0.85) continue;
      if (Math.abs(r.left - sr.left) > 2 || Math.abs(r.top - sr.top) > 2) continue;
      /* On Windows the layer that hides the artwork is the opaque one. */
      if (alphaOf(getComputedStyle(el).backgroundColor) <= 0) continue;
      return el;
    }
    return null;
  }

  function tagSidebar(frame) {
    var sidebar = sidebarColumn(frame);
    var root = sidebar ? (isWindows(frame) ? sidebarRootWindows(sidebar) : sidebarRoot(sidebar)) : null;
    if (sidebar && sidebar.getAttribute(ARTWORK_ATTR) !== "sidebar") sidebar.setAttribute(ARTWORK_ATTR, "sidebar");
    if (root) {
      var opaque = alphaOf(getComputedStyle(root).backgroundColor) > 0;
      if (opaque || isWindows(frame)) {
        if (root.getAttribute(ARTWORK_ATTR) !== "sidebar-root") root.setAttribute(ARTWORK_ATTR, "sidebar-root");
      } else if (root.hasAttribute(ARTWORK_ATTR)) {
        untag(root);
      }
    }
    return { column: sidebar, root: root };
  }

  /* The composer seat is a sticky full-width bar whose background runs from
     transparent to opaque --dsw-alias-bg-base, and only while the conversation
     is in its active phase. It can never pass `eligible`: its own backgroundColor
     is transparent and its backgroundImage is a gradient.

     The phase marker, not the computed gradient, decides the tag. Once the tag
     is on, our own `background-image: … !important` rule owns the computed
     value, so reading it back could only ever confirm the tag, never remove it
     when the conversation returns to its hero state. `data-phase` /
     `data-content-phase` are the attributes the Host's own selector keys on. */
  function hostUsesPhaseMarkers() {
    return !!document.querySelector("[data-phase], [data-content-phase]");
  }

  function tagComposerSeats(frame, phaseAware) {
    if (!frame) return;
    var seats = frame.querySelectorAll("[data-composer-seat]");
    for (var i = 0; i < seats.length; i++) {
      var seat = seats[i];
      var painting;
      if (phaseAware) {
        painting = !!seat.closest('[data-phase="active"], [data-content-phase="active"]');
      } else {
        /* No phase markers in this Host build: fall back to the Host's own
           gradient, which is still readable while the seat is untagged. */
        painting = getComputedStyle(seat).backgroundImage !== "none";
      }
      if (painting) {
        if (seat.getAttribute(ARTWORK_ATTR) !== "composer") seat.setAttribute(ARTWORK_ATTR, "composer");
      } else if (seat.hasAttribute(ARTWORK_ATTR)) {
        untag(seat);
      }
    }
  }

  /* Windows draws the title bar as the frame's top padding plus a ::before
     strip, so the frame itself must carry the tag and the CSS above paints its
     pseudo element. macOS has no such strip, and tagging the frame there would
     put the artwork behind the whole app shell. */
  function tagFrame(frame) {
    if (!frame) return;
    if (isWindows(frame)) {
      if (frame.getAttribute(ARTWORK_ATTR) !== "frame") frame.setAttribute(ARTWORK_ATTR, "frame");
    } else if (frame.hasAttribute(ARTWORK_ATTR)) {
      untag(frame);
    }
  }

  /* The Host's frame ends with a full-width `shell.bottom` row that spans all
     three columns and paints `background: var(--dsw-alias-bg-base)`. On Windows
     that opaque fill is the flat band across the very bottom of the window,
     below the sidebar and the transcript column, where the artwork stops dead.

     macOS does not show it: the frame there is transparent and the row's own
     base fill matches the tinted page. The row is therefore tagged on Windows
     only, and only when the Host actually renders it — an empty slot reserves
     no height, and an untagged zero-height row costs nothing. */
  function bottomRow(frame) {
    if (!frame || !isWindows(frame)) return null;
    var kids = frame.children;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i].hasAttribute("data-shell-bottom")) return kids[i];
    }
    return null;
  }

  function tagBottom(frame) {
    var el = bottomRow(frame);
    if (el && el.getAttribute(ARTWORK_ATTR) !== "bottom") {
      el.setAttribute(ARTWORK_ATTR, "bottom");
    }
    return el;
  }

  /* The plugin manager sticks its heading/tabs at the top of the scroll
     container and paints that strip with `[data-plugin-bar]::before` in
     --dsw-alias-bg-base. The strip is a pseudo-element, so the generic
     base-surface scan (which reads an element's own background) never sees it;
     the header ends up as a flat band after the list scrolls. Tag the Host's
     data-attributed bar and let ARTWORK_CSS paint its ::before. It is tagged
     whenever present (the rule only becomes visible once the Host sets
     data-natural and its ::before exists) so the transition to sticky needs no
     extra state: changing data-natural is observed below and repaints geometry. */
  function tagPluginBar(frame) {
    if (!frame) return;
    var bars = frame.querySelectorAll("[data-plugin-bar]");
    for (var i = 0; i < bars.length; i++) {
      if (bars[i].getAttribute(ARTWORK_ATTR) !== "plugin-bar") {
        bars[i].setAttribute(ARTWORK_ATTR, "plugin-bar");
      }
    }
  }

  function eligible(el, rgb) {
    var rect = el.getBoundingClientRect();
    if (rect.width < window.innerWidth * 0.2 || rect.height < window.innerHeight * 0.3) return false;
    var style = getComputedStyle(el);
    /* Do not clobber a surface that already owns a gradient or image. */
    if (style.backgroundImage !== "none") return false;
    return style.backgroundColor === rgb;
  }

  /* Cheap rejections first: an existing tag and a memoised miss. Only
     survivors pay for a rect + computed style read, and every caller finishes
     all reads before the first setAttribute (see applyTags) — so a scan forces
     one layout, not one per element. The overlay subtree is pruned by the
     traversal itself, so no per-element closest() walk is needed here: that
     ancestor walk was the O(N × depth) part of the old scan. */
  function mark(el, rgb, frame, out) {
    if (!el || el.nodeType !== 1 || el.hasAttribute(ARTWORK_ATTR) || checked.has(el)) return;
    if (el === frame) return;
    if (eligible(el, rgb)) out.push(el);
    else checked.add(el);
  }

  /* Breadth-first, collecting candidates so the caller can tag them in one
     write pass after all reads are done. No depth cap: a taggable surface is
     identified by its own size and paint, not by how deep the Host nests it,
     and a cap would silently stop tagging panels the Host moves deeper. */
  function collect(root, rgb, frame, out) {
    if (!root || root.nodeType !== 1) return;
    if (root.hasAttribute("data-shell-overlay") || root.id === OVERLAY_ID) return;
    /* One ancestor check per scan root, not per element. */
    if (typeof root.closest === "function" && root.closest("#" + OVERLAY_ID + ", [data-shell-overlay]")) return;
    mark(root, rgb, frame, out);
    var nodes = [root];
    for (var i = 0; i < nodes.length; i++) {
      var kids = nodes[i].children;
      for (var k = 0; k < kids.length; k++) {
        var child = kids[k];
        if (child.hasAttribute("data-shell-overlay") || child.id === OVERLAY_ID) continue;
        mark(child, rgb, frame, out);
        nodes.push(child);
      }
    }
  }

  function applyTags(out) {
    for (var i = 0; i < out.length; i++) out[i].setAttribute(ARTWORK_ATTR, "base");
    paintGeometry(out);
  }

  /* Publish each tagged surface's share of ONE viewport-sized picture.

     `background-attachment: fixed` used to do this for free, but a fixed
     attachment resolves against the nearest ancestor that establishes a
     containing block for fixed descendants — not against the viewport. The
     composer seat sets `will-change: transform` and the sidebar column is
     transformed while it animates, so both resolved the artwork against
     themselves: a second, differently-scaled copy of the picture, visible as a
     hard rectangular seam where the composer band, the sidebar foot and the
     transcript column met.

     Instead the image is `cover`-fitted to the viewport and then positioned per
     element so that it lands exactly where a fixed background would have put
     it: `size` is the viewport size, `position` is minus the element's offset
     inside the viewport. Every tagged surface therefore shows the same
     continuous picture, with no dependency on which ancestors transform. */
  function paintGeometry(elements) {
    if (!elements || !elements.length) return;
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    if (vw <= 0 || vh <= 0) return;
    var size = vw + "px " + vh + "px";
    /* Read every rect before the first write, so the whole pass costs one
       layout rather than one per element. */
    var rects = [];
    for (var i = 0; i < elements.length; i++) rects.push(elements[i].getBoundingClientRect());
    for (var j = 0; j < elements.length; j++) {
      var el = elements[j];
      if (!el || el.nodeType !== 1) continue;
      var rect = rects[j];
      /* The ::before strip on Windows is positioned by its own element, so it
         inherits that element's variables and needs no separate offset. */
      el.style.setProperty(ARTWORK_SIZE_TOKEN, size);
      el.style.setProperty(ARTWORK_POS_TOKEN, (-rect.left) + "px " + (-rect.top) + "px");
    }
  }

  /* Every tagged surface, whatever rule tagged it (the generic base scan, the
     sidebar, the composer seat, the Windows title bar), has to carry the same
     geometry or the seam comes back on that one surface. */
  function paintAll() {
    var tagged = document.querySelectorAll("[" + ARTWORK_ATTR + "]");
    var list = [];
    for (var i = 0; i < tagged.length; i++) list.push(tagged[i]);
    if (!list.length) return;
    paintGeometry(list);
    retargetGeometryObserver();
  }

  /* Untagging must also drop the two geometry variables, or a surface the Host
     repaints for another reason keeps a stale offset. */
  function untag(el) {
    if (!el) return;
    el.removeAttribute(ARTWORK_ATTR);
    if (el.style) {
      el.style.removeProperty(ARTWORK_SIZE_TOKEN);
      el.style.removeProperty(ARTWORK_POS_TOKEN);
    }
  }

  function refresh() {
    if (!active) return;
    var frame = currentFrame();
    if (!frame) return;
    var rgb = targetColor();
    if (!rgb) return;
    checked = new WeakSet();
    var sidebar = tagSidebar(frame);
    var phaseAware = hostUsesPhaseMarkers();
    tagComposerSeats(frame, phaseAware);
    tagFrame(frame);
    var bottom = tagBottom(frame);
    tagPluginBar(frame);

    /* A semantic base surface still resolves to the active base color after
       the season changes; a coincidental match with another token does not. */
    var tagged = document.querySelectorAll("[" + ARTWORK_ATTR + "]");
    for (var t = 0; t < tagged.length; t++) {
      var old = tagged[t];
      var kind = old.getAttribute(ARTWORK_ATTR);
      if (kind === "frame") {
        if (old !== frame || !isWindows(frame)) untag(old);
        continue;
      }
      if (kind === "composer") {
        var stillPainting = phaseAware
          ? !!old.closest('[data-phase="active"], [data-content-phase="active"]')
          : getComputedStyle(old).backgroundImage !== "none";
        if (!frame.contains(old) || !stillPainting) untag(old);
        continue;
      }
      if (kind === "sidebar" || kind === "sidebar-root") {
        if (!frame.contains(old) || (old !== sidebar.column && old !== sidebar.root)) untag(old);
        continue;
      }
      /* The bottom row keeps its tag only while it is still the row the Host
         renders. A rebuild hands back a new node, and the old one must lose
         both the tag and its two geometry variables. */
      if (kind === "bottom") {
        if (old !== bottom) untag(old);
        continue;
      }
      /* The plugin bar belongs to whichever page is showing, and its rect moves
         (and data-natural appears) as the list scrolls. Keep the tag while the
         Host still renders it as a plugin bar; everything else gets untagged. */
      if (kind === "plugin-bar") {
        if (!frame.contains(old) || !old.hasAttribute("data-plugin-bar")) untag(old);
        continue;
      }
      if (!frame.contains(old) || old === sidebar.column || getComputedStyle(old).backgroundColor !== rgb) untag(old);
    }

    var out = [];
    var children = frame.children;
    for (var i = 0; i < children.length; i++) collect(children[i], rgb, frame, out);
    applyTags(out);
    paintAll();
  }

  function enqueue(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.hasAttribute("data-shell-overlay") || el.id === OVERLAY_ID) return;
    if (typeof el.closest === "function" && el.closest("#" + OVERLAY_ID + ", [data-shell-overlay]")) return;
    /* A node whose ancestor is already queued is covered by that ancestor's
       scan; keeping both would rescan the same subtree twice. */
    for (var p = el.parentElement; p; p = p.parentElement) {
      if (pending.has(p)) return;
    }
    pending.add(el);
  }

  function flush() {
    timer = 0;
    if (!active) {
      pending.clear();
      return;
    }
    var frame = currentFrame();
    if (!frame) {
      pending.clear();
      return;
    }
    if (dirtyAll) {
      dirtyAll = false;
      pending.clear();
      refresh();
      return;
    }
    var rgb = targetColor();
    var queue = [];
    pending.forEach(function (el) { queue.push(el); });
    pending.clear();
    if (!rgb) return;
    tagSidebar(frame);
    tagComposerSeats(frame, hostUsesPhaseMarkers());
    tagFrame(frame);
    tagBottom(frame);
    tagPluginBar(frame);
    var out = [];
    for (var i = 0; i < queue.length; i++) {
      var root = queue[i];
      if (!root || root.nodeType !== 1) continue;
      if (root !== frame && !frame.contains(root)) continue;
      collect(root, rgb, frame, out);
    }
    applyTags(out);
    paintAll();
  }

  function schedule() {
    if (!timer) timer = setTimeout(flush, 60);
  }

  function onMutations(records) {
    if (!active) return;
    var dirty = false;
    for (var i = 0; i < records.length; i++) {
      var record = records[i];
      if (record.type === "childList") {
        for (var j = 0; j < record.addedNodes.length; j++) {
          var added = record.addedNodes[j];
          if (added.nodeType === 1) {
            enqueue(added);
            dirty = true;
          }
        }
      } else if (record.type === "attributes") {
        var target = record.target;
        /* Theme switches rewrite body/html style and class in bulk; that is
           the Host's own work and needs no rescan from us. */
        if (target === document.body || target === document.documentElement) continue;
        if (target.nodeType !== 1) continue;
        checked.delete(target);
        enqueue(target);
        dirty = true;
      }
    }
    if (dirty) schedule();
  }

  function onResize() {
    if (!active) return;
    dirtyAll = true;
    schedule();
  }

  /* Geometry is a snapshot of each surface's viewport rect, so it has to be
     retaken whenever that rect changes without a resize event: the composer
     seat grows taller as the draft grows, and the sidebar column narrows while
     it animates. A ResizeObserver covers both without polling, and it observes
     the elements rather than the window, so it stays cheap. */
  function watchGeometry() {
    if (geometryObserver || typeof ResizeObserver !== "function") return;
    geometryObserver = new ResizeObserver(function () {
      if (!active) return;
      paintAll();
    });
    retargetGeometryObserver();
  }

  function retargetGeometryObserver() {
    if (!geometryObserver) return;
    var current = document.querySelectorAll("[" + ARTWORK_ATTR + "]");
    var seen = new Set();
    for (var i = 0; i < current.length; i++) {
      seen.add(current[i]);
      if (!observedGeometry.has(current[i])) {
        observedGeometry.add(current[i]);
        geometryObserver.observe(current[i]);
      }
    }
    observedGeometry.forEach(function (el) {
      if (!seen.has(el)) {
        geometryObserver.unobserve(el);
        observedGeometry.delete(el);
      }
    });
  }

  function stopGeometryObserver() {
    if (geometryObserver) {
      geometryObserver.disconnect();
      geometryObserver = null;
    }
    observedGeometry.clear();
  }

  function start() {
    if (active) {
      /* Already mounted: a config change only needs the tags re-validated, and
         scheduling keeps it off the click's critical path. */
      dirtyAll = true;
      schedule();
      return;
    }
    active = true;
    styleNode = document.getElementById(SKIN_STYLE_ID) || document.createElement("style");
    styleNode.id = SKIN_STYLE_ID;
    styleNode.textContent = ARTWORK_CSS;
    (document.head || document.documentElement).appendChild(styleNode);
    refresh();
    observer = new MutationObserver(onMutations);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-phase", "data-content-phase", "data-dockkit-pane-active", "hidden", "data-natural", "data-compact"]
    });
    window.addEventListener("resize", onResize);
    watchGeometry();
  }

  function stop() {
    active = false;
    dirtyAll = false;
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    pending.clear();
    window.removeEventListener("resize", onResize);
    stopGeometryObserver();
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (styleNode) {
      styleNode.remove();
      styleNode = null;
    }
    var tagged = document.querySelectorAll("[" + ARTWORK_ATTR + "]");
    for (var i = 0; i < tagged.length; i++) untag(tagged[i]);
    /* The fade band is no longer painted by us, but a page that hot-reloaded
       from a build which did paint it still carries the two geometry
       variables on it, so clear them here rather than leave them behind. */
    var fades = document.querySelectorAll(FADE_SELECTOR);
    for (var f = 0; f < fades.length; f++) untag(fades[f]);
  }

  return { start: start, stop: stop };
}

/* Mix a token value between the Host neutral (t=0) and the seasonal colour (t=1).
   Non-colour values (rgba borders) are returned untouched — blending them would
   change their alpha meaning rather than their hue. */
function mixTowardNeutral(value, t, mode, tokenName) {
  if (t >= 1) return value;
  var neutral = NEUTRAL_BASE[mode] && NEUTRAL_BASE[mode][tokenName];
  var match = /^#([0-9a-f]{6})$/i.exec(value);
  if (!neutral || !match) return value;
  var digits = match[1];
  var target = [0, 2, 4].map(function (i) { return parseInt(digits.substr(i, 2), 16); });
  var mixed = target.map(function (v, i) { return Math.round(neutral[i] + (v - neutral[i]) * t); });
  return "#" + mixed.map(function (v) { return v.toString(16).padStart(2, "0"); }).join("");
}

function themeSkinDriver(ctx) {
  var current = null;      /* disposer of the layer currently stacked */
  var lastKey = "";
  var surfaces = createArtworkSurfaces();
  /* The skin is not only rendered by the settings page: it must see the
     persisted Host value even when no settings component is mounted. */
  var form = ctx.configForms && typeof ctx.configForms.get === "function" ? ctx.configForms.get(ENTRY) : null;

  var unsubscribe = subscribeConfig(function () { sync(); });
  var unsubscribeForm = form && typeof form.subscribe === "function"
    ? form.subscribe(function () { sync(); })
    : function () {};

  function readConfig() {
    var snapshot = form && typeof form.getSnapshot === "function" ? form.getSnapshot() : null;
    var remote = snapshot && snapshot.status === "ready" && snapshot.value ? snapshot.value : {};
    return engine.normalizeConfig(Object.assign({}, engine.DEFAULTS, remote, CONFIG));
  }

  function clear() {
    surfaces.stop();
    if (current) { try { current(); } catch (error) {} current = null; }
    themeLayerState = { active: false, season: "", mode: "", count: 0 };
  }

  function sync() {
    if (!ctx.theme || typeof ctx.theme.overrideTokens !== "function") return;
    var config = readConfig();
    var season = engine.resolveSkinSeason(config);
    var style = config.skinStyle === "canvas" ? "canvas" : "tint";
    /* Strength is per season and has no global fallback: winter may be 100
       while summer sits at 40, and 0 on that season means "do not draw". */
    var strength = season ? engine.skinStrengthFor(season, config) / 100 : 0;
    if (!season || strength <= 0) {
      if (lastKey !== "off") { lastKey = "off"; clear(); }
      return;
    }
    /* The strength dial is a real ramp, not an on/off switch: each token is mixed
       from the Host's neutral toward the seasonal colour. Re-applying on every
       step is cheap — overrideTokens replaces the layer for this source. */
    var key = season + ":" + Math.round(strength * 100) + ":" + style;
    if (key === lastKey) return;
    lastKey = key;
    clear();
    var tokens = SEASONAL_TOKENS[season];
    if (!tokens) return;
    /* Every token must carry a { light, dark } pair: the Host rejects bare
       strings on purpose, because a single value goes illegible when the user
       switches colour scheme. */
    var overrides = {};
    var names = Object.keys(tokens.light);
    for (var i = 0; i < names.length; i++) {
      var name = names[i];
      if (typeof tokens.dark[name] !== "string") continue;
      overrides[name] = {
        light: mixTowardNeutral(tokens.light[name], strength, "light", name),
        dark: mixTowardNeutral(tokens.dark[name], strength, "dark", name)
      };
    }
    /* Canvas mode keeps every color token a color. The artwork is published
       through a private variable and applied as a background-image only to
       tagged large base surfaces, so background-color / color-mix / gradient
       stop consumers of --dsw-alias-bg-base keep working. */
    if (style === "canvas") {
      overrides[ARTWORK_TOKEN] = {
        light: canvasArtworkValue(season, "light", strength),
        dark: canvasArtworkValue(season, "dark", strength)
      };
      /* A picture behind the text costs contrast that a flat fill did not,
         and the loss lands on tertiary labels first. Pushing the three label
         colours toward the scheme extreme buys back the measured shortfall
         (worst case 3.14:1 -> 5.12:1) without touching the artwork. */
      for (var d = 0; d < CANVAS_LABEL_TOKENS.length; d++) {
        var labelToken = CANVAS_LABEL_TOKENS[d];
        overrides[labelToken] = {
          light: deepenForCanvas(tokens.light[labelToken], "light"),
          dark: deepenForCanvas(tokens.dark[labelToken], "dark")
        };
      }
    }
    try {
      current = ctx.theme.overrideTokens(PACKAGE, overrides);
    } catch (error) {
      current = null;
    }
    if (current && style === "canvas") surfaces.start();
    else surfaces.stop();
    themeLayerState = {
      active: !!current,
      season: season,
      mode: Math.round(strength * 100) + "%",
      count: names.length
    };
  }

  sync();
  return function () {
    unsubscribeForm();
    unsubscribe();
    clear();
  };
}

function apply(ctx) {
  /* Host-owned appearance. The controls are only a shortcut to the same
     preferences DSH's Appearance row writes, so there is no plugin config,
     no scheduler and no optimistic copy to drift out of sync. */
  ctx.effect(function () {
    var runtime = ctx.theme;
    if (!runtime || typeof runtime.getTheme !== 'function') {
      publishHostAppearance(null);
      return function () {};
    }
    hostAppearanceRuntime = runtime;
    publishHostAppearance(runtime.getTheme());
    var offChange = typeof ctx.on === 'function'
      ? ctx.on('theme/change', function (snapshot) {
        if (hostAppearanceRuntime === runtime) publishHostAppearance(snapshot);
      })
      : null;
    return function () {
      if (typeof offChange === 'function') offChange();
      if (hostAppearanceRuntime === runtime) hostAppearanceRuntime = null;
      publishHostAppearance(null);
    };
  }, "dsh-theme-four-seasons: host appearance bridge");

  ctx.effect(function () {
    return ctx.locale.register(PACKAGE, {
      en: { name: "Four Seasons" },
      zh: { name: DISPLAY_NAME }
    });
  }, "dsh-theme-four-seasons: locale");

  /* The settings page: 0.2.1-rc.2 has no auto-generated plugin config page, so
     the reachable home is one page in the Settings navigation. `inject` hands
     the page its form; `label` is the nav text. */
  ctx.slots.inject("settings.section", function () {
    return ctx.slots.register({
      name: "settings.section",
      id: "four-seasons",
      order: 60,
      label: function () { return DISPLAY_NAME; },
      inject: function () {
        return { configForm: ctx.configForms ? ctx.configForms.get(ENTRY) : undefined };
      }
    }, FourSeasonsConfig);
  });

  /* Season switch inside the composer tool row. */
  ctx.slots.inject("conversation.input.left", function () {
    return ctx.slots.register({
      name: "conversation.input.left",
      id: "four-seasons-quick",
      order: 30,
      inject: function () {
        return { configForm: ctx.configForms ? ctx.configForms.get(ENTRY) : undefined };
      }
    }, ComposerQuickEntry);
  });

  /* Invisible session-scope companion: the only place with useProjection,
     publishing the token-flow signal that the root-scope drawing layer reads.
     Without this registration the layer always saw the initial default and
     the documented density-follows-token behaviour never ran. */
  ctx.slots.inject("conversation.input.left", function () {
    return ctx.slots.register({
      name: "conversation.input.left",
      id: "four-seasons-signal",
      order: 31
    }, TokenBridge);
  });

  /* Root-scope full-screen layer: portal to document.body so the frame's
     overflow:hidden cannot clip it, and z-index is ours to choose. */
  ctx.slots.inject("shell.overlay", function () {
    return ctx.slots.register({
      name: "shell.overlay",
      id: "four-seasons",
      order: 60,
      /* The slot renderer only hands `inject` results to the component. Without
         this the layer's props.configForm was always undefined, so the layer
         never saw the persisted season and fell back to DEFAULTS (winter). */
      inject: function () {
        return { configForm: ctx.configForms ? ctx.configForms.get(ENTRY) : undefined };
      }
    }, FourSeasonsPortal);
  });

  /* Seasonal skin, through the Host's own theme API. No DOM rewriting, no extra
     page layer: `ctx.theme.overrideTokens` stacks a token layer that the Host
     folds into the active theme, and removing it restores exactly what it
     covered. This is the extension point the theme package documents for
     third-party skins. */
  ctx.effect(function () {
    return themeSkinDriver(ctx);
  }, "dsh-theme-four-seasons: seasonal palette layer");

  /* Quick entry and the settings page stay out of the way until the layer is
     proven to render: a bad registration there once took the whole Settings
     panel down with it. Re-enable them one at a time after the effect shows. */
}

    return { name: PACKAGE, inject: inject, apply: apply };
  }
});
