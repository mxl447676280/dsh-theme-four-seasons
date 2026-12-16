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
var SKIN_LABELS = { auto: '跟随季节', off: '不显示皮肤' };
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
    observer.observe(document.body, { attributes: true, attributeFilter: ["class", "data-ds-dark-theme", "style"] });
    if (document.documentElement) observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-ds-theme-source", "style"] });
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
    if (previous !== null && cumulative > previous) { pendingDelta.current += cumulative - previous; sampler.update(cumulative - previous, Date.now()); }
    lastCumulative.current = cumulative;
    var next = sampler.evaluate(occupancy, Date.now());
    var idled = next.idle === true;
    var rate = Math.round(next.rate * 10) / 10;
    if (previous !== null && rate === lastRate.current && idled === lastIdle.current) return;
    lastRate.current = rate;
    lastIdle.current = idled;
    setSignal({ mult: next.mult, occupancy: occupancy, cumulative: cumulative, rate: rate, delta: pendingDelta.current });
    pendingDelta.current = 0;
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
    var onVisibility = function () {
      if (document.hidden) renderer.stop();
      else renderer.start();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return function () {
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
      config.maxParticles, config.drawBudget, config.safeStrength, config.degradeFps]);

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
    renderer.update(tokenSignal.delta || 0, Date.now());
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
  var remote = ready ? snapshot.value : {};
  var local = useLocalConfig();
  var timers = React.useRef({});
  var value = Object.assign({}, engine.DEFAULTS, remote, local);
  var onChange = function (key, next) {
    publishConfig({ [key]: next });
    if (!form) return;
    if (timers.current[key]) clearTimeout(timers.current[key]);
    var immediate = typeof next === "boolean" || typeof next === "string";
    var write = function () {
      try {
        var result = form.mutate([{ op: "set", path: [key], value: next }]);
        if (result && result.catch) result.catch(function () {});
      } catch (error) {}
    };
    if (immediate) { write(); return; }
    timers.current[key] = setTimeout(write, 250);
  };
  React.useEffect(function () { return function () {
    Object.keys(timers.current).forEach(function (key) { clearTimeout(timers.current[key]); });
  }; }, []);
  return h("div", null,
    h(Header, null),
    ready ? null : h("div", { style: { margin: "0 0 12px", fontSize: 12, lineHeight: 1.5, color: colors.tertiary } },
      "宿主配置暂不可写，下面的调整只在本次会话内生效。"),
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
      title: disabled ? '需要先开启页面皮肤' : undefined,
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

function ComposerQuickEntry(props) {
  var form = useConfigForm(props);
  var snapshot = useConfigSnapshot(form);
  var local = useLocalConfig();
  var appearance = useHostAppearance();
  var remote = (snapshot && snapshot.status === 'ready' ? snapshot.value : null) || {};
  var config = engine.normalizeConfig(Object.assign({}, engine.DEFAULTS, remote, local));
  var [open, setOpen] = React.useState(false);
  /* Disabled while an actor is already crossing the floor: a second clear has
     nothing left to clear, and the engine refuses it anyway. */
  var [clearing, setClearing] = React.useState(false);
  React.useEffect(function () {
    if (!clearing) return undefined;
    var timer = setTimeout(function () { setClearing(false); }, 2600);
    return function () { clearTimeout(timer); };
  }, [clearing]);
  var rootRef = React.useRef(null);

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
  /* The entry is always rendered. It used to be switchable, but it is the only
     way to change season without opening Settings, so hiding it only ever cost
     the user a step; the setting is kept in the schema for older configs and
     ignored on purpose. */

  var write = function (key, next) {
    publishConfig({ [key]: next });
    if (!form) return;
    try {
      var result = form.mutate([{ op: 'set', path: [key], value: next }]);
      if (result && result.catch) result.catch(function () {});
    } catch (error) {}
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

  return h('div', { ref: rootRef, style: { position: 'relative', display: 'inline-flex' } },
    h(PopStyles, null),
    h('button', {
      type: 'button', title: DISPLAY_NAME + '特效', 'aria-label': DISPLAY_NAME + '特效设置',
      'aria-expanded': open ? 'true' : 'false',
      onClick: function () { setOpen(!open); },
      className: 'dsh-fs-icon', 'data-open': open ? 'true' : 'false'
    }, SEASON_GLYPH[seasonKey] || '\u274B'),
    open ? h('div', { className: 'dsh-fs-card', style: panelVars },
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
      h('div', { className: 'dsh-fs-caption' }, '页面皮肤'),
      h('div', { className: 'dsh-fs-pair' },
        /* Both switches read the engine's single spec, so this popover and the
           settings page cannot drift apart again. The canvas is a way of
           drawing the skin, so it stays inert while the skin is off. */
        PopToggle({
          label: '皮肤',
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
        h('div', { className: 'dsh-fs-pair' },
          slider('SkinOpacity', 0, 100, 1, '%'))) : null,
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

/* Surface tokens canvas mode hands to the artwork. Deliberately only the two
   that paint a full region — the main frame and the sidebar column. Cards,
   popovers, code blocks and inputs keep their flat seasonal fills, which is
   what keeps text on them as readable as it is in tint mode. */
var CANVAS_SURFACE_TOKENS = [
  "--dsw-alias-bg-base",
  "--dsw-specific-sidebar-fill"
];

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

/* Canvas mode paints the season's artwork INTO the surface token instead of
   recolouring it. `background` is a shorthand, so a url() is a legal value
   here: every element that says `background: var(--dsw-alias-bg-base)` gets
   the same declaration, with no host CSS rewritten.

   `fixed` is what makes it read as one page. Without it each element would
   paint its own copy of the artwork, so the terminal, the sidebar and the
   frame would show three different crops of the same picture. Pinned to the
   viewport, every element clips the SAME image to its own box, so the seams
   disappear and the artwork stays continuous across panels.

   The leading gradient is the wash: a flat veil whose alpha falls as the
   per-season strength rises, so the dial still means "how much skin".
   Text and borders keep their flat seasonal colours from the token set, which
   is why canvas mode stays legible without touching anything else. */
function canvasSurfaceValue(season, mode, strength) {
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
  return "linear-gradient(" + wash + "," + wash + "), url(\"" + uri + "\") center / cover no-repeat fixed";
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

  var unsubscribe = subscribeConfig(function () { sync(); });

  function readConfig() {
    return engine.normalizeConfig(Object.assign({}, engine.DEFAULTS, CONFIG));
  }

  function clear() {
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
    /* Canvas mode swaps only the SURFACE tokens for the artwork. Text,
       borders, states and buttons keep the flat seasonal colours above, so
       contrast is unchanged from tint mode and nothing has to be re-audited. */
    if (style === "canvas") {
      for (var c = 0; c < CANVAS_SURFACE_TOKENS.length; c++) {
        var token = CANVAS_SURFACE_TOKENS[c];
        overrides[token] = {
          light: canvasSurfaceValue(season, "light", strength),
          dark: canvasSurfaceValue(season, "dark", strength)
        };
      }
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
    themeLayerState = {
      active: !!current,
      season: tokens.label || season,
      mode: Math.round(strength * 100) + "%",
      count: Object.keys(overrides).length
    };
  }

  sync();
  return function () {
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

  /* Root-scope full-screen layer: portal to document.body so the frame's
     overflow:hidden cannot clip it, and z-index is ours to choose. */
  ctx.slots.inject("shell.overlay", function () {
    return ctx.slots.register({
      name: "shell.overlay",
      id: "four-seasons",
      order: 60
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
