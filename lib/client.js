/* Every line below lives inside the Lazy-CJS factory: the bundle is served as a
   classic <script> (no type=module), so module syntax and a bare top-level
   require() would both be fatal syntax/reference errors. */
window.__ModuleLoader__.load({
  id: "dsh-theme-four-seasons",
  factory: function (require) {

/* dsh-theme-four-seasons — seasonal particle engine (browser only). */
var SEASONS = [
  { id: "spring", months: [2, 3, 4] },
  { id: "summer", months: [5, 6, 7] },
  { id: "autumn", months: [8, 9, 10] },
  { id: "winter", months: [11, 0, 1] }
];

var LAYER_IDS = ["far", "mid"];
var LAYER_SIZE = {
  far: { min: 1, max: 2 },
  mid: { min: 2.5, max: 4 }
};
var LAYER_SPEED = { far: 0.4, mid: 1 };
var BASE_WIDTH = { far: 12, mid: 20 };

/* Palettes per season and colour scheme.
   dark:  bright, high-luminance bodies with glowing accents (they sit on a
          near-black background and need to emit light).
   light: desaturated mid-tone bodies with a DARK edge — the edge is what makes
          a particle readable on a near-white background. Accents are deeper,
          not lighter, because a pale accent vanishes on white. */
var PALETTES = {
  spring: {
    /* cherry: dusty rose body, deep rose edge, blush highlight */
    light: { body: "#F0AEC4", edge: "#C4708E", accent: "#FCD9E4" },
    dark: { body: "#FF9BC2", edge: "#FFC3DC", accent: "#E96F9F" }
  },
  summer: {
    /* fireflies: light mode uses a warm amber (a lime glow is invisible on
       white), dark mode keeps the electric lime */
    light: { body: "#E8A63C", edge: "#B87A20", accent: "#FFEFC2" },
    dark: { body: "#C6F26B", edge: "#8FE36A", accent: "#FFD86E" }
  },
  autumn: {
    /* maple: the original rust (#D26A42) composited far darker than the other
       three seasons — the maple read as "heavy" in light mode and, because its
       body was also the dimmest colour, as nearly invisible in dark mode.
       Both were solved against the peer seasons and land within 0.1 of their
       average composited contrast: light #E59A6B -> 1.43 (peers ~1.42),
       dark #FFC79E -> 3.77 (peers average 3.83). The edge and accent moved with
       the body, or the outline alone would still look darker than its fill. */
    light: { body: "#E59A6B", edge: "#B06A3E", accent: "#F7C79B" },
    dark: { body: "#FFC79E", edge: "#FFD9B4", accent: "#E8905E" }
  },
  winter: {
    /* snow: light mode uses blue-grey with a steel edge (white-on-white is
       invisible); dark mode keeps the bright ice-blue with a white crest */
    light: { body: "#B6C8DC", edge: "#7E96B0", accent: "#E6F0FA" },
    dark: { body: "#EAF4FF", edge: "#9CC4E8", accent: "#FFFFFF" }
  }
};

/* Every season carries its own full set of visual settings. The old design had
   global sliders plus per-season overrides where 0 meant "follow the global";
   that made "why doesn't my change do anything" the most common confusion, and
   it could not express a per-season SIZE at all. Strings below are the season
   keys; the flattened config keys are e.g. winterDensity, winterSize. */
var SEASON_IDS = ["spring", "summer", "autumn", "winter"];

var PER_SEASON_DEFAULTS = {
  density: 1,       /* 粒子数量倍率 */
  opacity: 1,       /* 粒子不透明度倍率 */
  size: 1,          /* 粒子大小倍率 */
  speed: 1,         /* 飘落速度倍率 */
  sway: 100,        /* 摆动幅度 0-100 */
  pileSpeed: 1,     /* 堆积速度倍率 */
  clearAt: 1,       /* 清场阈值（越小越常清） */
  actorSpeed: 1,    /* 清场角色速度倍率 */
  skinOpacity: 100, /* 皮肤浓度 0-100% */
  accumulation: true,
  typingEffect: true,
  farPercent: 55,
  midPercent: 45,
  /* Engine caps, per season: winter can afford more flakes than summer can
     fireflies, so these are a season's own budget rather than a global one. */
  maxParticles: 180,
  drawBudget: 240,
  degradeFps: 45
};

var DEFAULTS = {
  season: "auto",
  /* "full" = the whole viewport rains evenly. "safe" fades out the reading
     column; "conversation" confines particles to the conversation panel. */
  scope: "full",
  overlayPolicy: "avoid",
  reducedMotion: "system",
  /* The quick entry is always on: it is the only way to change season without
     opening Settings, so a switch that hides it only ever costs the user a step. */
  showQuickEntry: true,
  safeStrength: 70,
  /* Canvas skin palette: white/off/season. The per-season strength lives in
     <season>SkinOpacity above. */
  skin: "auto",
  /* How the skin is drawn. "canvas" puts the season's full SVG artwork behind
     the surface tokens; "tint" recolours them flat. Orthogonal to skin, which
     picks WHICH season is drawn. Canvas is the default because it is what the
     design ships and what the previews show; tint stays one switch away. */
  skinStyle: "canvas"
};
/* Flatten the per-season defaults into DEFAULTS (winterDensity ...). */
for (var si = 0; si < SEASON_IDS.length; si++) {
  var sid = SEASON_IDS[si];
  for (var pk in PER_SEASON_DEFAULTS) {
    var cap = pk.charAt(0).toUpperCase() + pk.slice(1);
    DEFAULTS[sid + cap] = PER_SEASON_DEFAULTS[pk];
  }
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function num(value, fallback) {
  return typeof value === "number" && isFinite(value) ? value : fallback;
}

function bool(value, fallback) {
  return typeof value === "boolean" ? value : fallback;
}

function str(value, fallback, allowed) {
  return typeof value === "string" && allowed.indexOf(value) >= 0 ? value : fallback;
}

/* Typing splash: how many motes one keystroke sheds. This used to be a plain
   on/off boolean with the count hard-coded at 9, which meant the only two
   possible behaviours were "nothing" and "the full burst". It is a number now:
   0 is off, SPLASH_MAX is the burst the boolean used to give, and anything
   between is a thinner scatter. The slider, the engine and the settings page
   all read the bounds from here. */
var SPLASH_MAX = 9;

/* The splash count for one season. A config written by an older build stores
   `true`/`false`, so both are accepted: `true` maps to the old full burst and
   `false` to off, which keeps a saved profile behaving exactly as it did. */
function splashAmount(season, config) {
  var value = config && config[season + "TypingEffect"];
  if (value === true) return SPLASH_MAX;
  if (value === false) return 0;
  var n = num(value, SPLASH_MAX);
  return Math.round(clamp(n, 0, SPLASH_MAX));
}

/* Keep only what the renderer actually reads. Removed knobs (traceGrowth,
   farParallax, sampleInterval) were declared but never consulted, so they are
   dropped rather than migrated. */
function normalizeConfig(raw) {
  var src = raw || {};
  var out = {
    season: str(src.season, DEFAULTS.season, ["auto", "spring", "summer", "autumn", "winter"]),
    scope: str(src.scope, DEFAULTS.scope, ["full", "safe", "conversation"]),
    overlayPolicy: str(src.overlayPolicy, DEFAULTS.overlayPolicy, ["avoid", "below", "above"]),
    reducedMotion: str(src.reducedMotion, DEFAULTS.reducedMotion, ["system", "force", "ignore"]),
    showQuickEntry: true,
    safeStrength: clamp(num(src.safeStrength, 70), 0, 100),
    skin: str(src.skin, DEFAULTS.skin, ["auto", "off", "spring", "summer", "autumn", "winter"]),
    skinStyle: str(src.skinStyle, DEFAULTS.skinStyle, ["tint", "canvas"])
  };
  /* Per-season block, filled uniformly so `seasonKey + 'Density'` can never be
     undefined and every season has a complete, independent profile. */
  for (var i = 0; i < SEASON_IDS.length; i++) {
    var sk = SEASON_IDS[i];
    out[sk + "Density"] = clamp(num(src[sk + "Density"], 1), 0.1, 2.5);
    out[sk + "Opacity"] = clamp(num(src[sk + "Opacity"], 1), 0.1, 1.6);
    out[sk + "Size"] = clamp(num(src[sk + "Size"], 1), 0.4, 2.2);
    out[sk + "Speed"] = clamp(num(src[sk + "Speed"], 1), 0.3, 3);
    out[sk + "Sway"] = clamp(num(src[sk + "Sway"], 100), 0, 100);
    out[sk + "PileSpeed"] = clamp(num(src[sk + "PileSpeed"], 1), 0.2, 2.5);
    out[sk + "ClearAt"] = clamp(num(src[sk + "ClearAt"], 1), 0.2, 2.5);
    out[sk + "ActorSpeed"] = clamp(num(src[sk + "ActorSpeed"], 1), 0.3, 2.5);
    out[sk + "SkinOpacity"] = Math.round(clamp(num(src[sk + "SkinOpacity"], 100), 0, 100));
    out[sk + "Accumulation"] = bool(src[sk + "Accumulation"], true);
    out[sk + "TypingEffect"] = splashAmount(sk, src);
    out[sk + "FarPercent"] = clamp(num(src[sk + "FarPercent"], 55), 0, 100);
    out[sk + "MidPercent"] = clamp(num(src[sk + "MidPercent"], 45), 0, 100);
    out[sk + "MaxParticles"] = Math.round(clamp(num(src[sk + "MaxParticles"], 180), 0, 300));
    out[sk + "DrawBudget"] = Math.round(clamp(num(src[sk + "DrawBudget"], 240), 50, 300));
    out[sk + "DegradeFps"] = Math.round(clamp(num(src[sk + "DegradeFps"], 45), 15, 60));
  }
  return out;
}

/* Seasonal lookups. Each returns the active season's own value, defaulting to
   the season's default when absent; there is no global fallback any more. */
function seasonValue(config, season, suffix, fallback) {
  var value = num(config && config[season + suffix], fallback);
  return value;
}

function seasonForDate(date) {
  var month = (date || new Date()).getMonth();
  for (var i = 0; i < SEASONS.length; i++) {
    if (SEASONS[i].months.indexOf(month) >= 0) return SEASONS[i].id;
  }
  return "winter";
}

/* "auto" follows the seasonal calendar, "off" removes the layer entirely, and a
   season name pins it. Kept here so the layer and the settings page can never
   disagree about what is currently drawn. */
function resolveSkinSeason(config, date) {
  var skin = config && config.skin ? config.skin : "auto";
  if (!switchIsOn("skin", config)) return null;
  if (skin !== "auto") return skin;
  /* "auto" means "follow the season the particles are showing", not "follow the
     calendar". Reading the date here ignored an explicit season pick, so
     switching 春 → 秋 changed the particles and left the skin on whatever the
     calendar said. The calendar is only the fallback when the season itself is
     on auto. */
  var season = config && config.season ? config.season : "auto";
  if (season !== "auto") return season;
  return seasonForDate(date || new Date());
}

/* ---------- switch fields: one definition, every surface ----------

   Some settings are strings, not booleans: `skin` is 'auto' | 'off' and
   `skinStyle` is 'canvas' | 'tint'. Every UI that renders them as a switch has
   to know which string means on, which means off, and how to go back and forth.
   That knowledge used to be copy-pasted into the settings page and the popover
   separately, so the page once wrote `false` into a string field and went dead
   while the popover kept working. It is declared ONCE here instead, and both
   surfaces read it — adding a third surface cannot reintroduce the bug. */
var SWITCH_SPECS = {
  /* The schema still accepts a pinned season for `skin` (older configs and
     hand-edited files), and a pinned season is an ON state: treating it as off
     would silently drop a value the schema itself validates. */
  skin: { on: "auto", off: "off", onValues: ["auto"].concat(SEASON_IDS) },
  skinStyle: { on: "canvas", off: "tint" }
};

/* Is this switch on, for whatever shape its value happens to be? */
function switchIsOn(key, config) {
  var spec = SWITCH_SPECS[key];
  if (!spec) return !!(config && config[key]);
  if (spec.onValues) return spec.onValues.indexOf(config && config[key]) >= 0;
  return (config && config[key]) === spec.on;
}

/* The value to store when the user flips the switch to `on`. */
function switchValue(key, on) {
  var spec = SWITCH_SPECS[key];
  if (!spec) return !!on;
  return on ? spec.on : spec.off;
}

/* Canvas strength for one season, in percent — its own value, independent of the
   others. 0 means "do not draw the skin for this season". */
function skinStrengthFor(season, config) {
  return Math.round(clamp(num(config && config[season + "SkinOpacity"], 100), 0, 100));
}

function weightFor(config, layer, season) {
  if (layer === "far") return seasonValue(config, season, "FarPercent", 55);
  return seasonValue(config, season, "MidPercent", 45);
}

/* Split a total particle count across the two parallax layers without losing the remainder. */
function splitCounts(total, config, season) {
  var weights = [weightFor(config, "far", season), weightFor(config, "mid", season)];
  var sum = weights[0] + weights[1];
  if (sum <= 0) return { far: total, mid: 0 };
  var far = Math.floor((total * weights[0]) / sum);
  return { far: far, mid: total - far };
}

/* ---------- token flow — smooths raw usage samples into a density multiplier ---------- */

function createFlowSampler(options) {
  var settings = options || {};
  var windowMs = num(settings.windowMs, 30000);
  var idleMs = num(settings.idleMs, 6000);
  var samples = [];
  var cumulative = null;
  var occupancy = 0;
  var smoothed = 1;
  /* Seeded with the clock rather than 0: with 0 the very first evaluate()
     reported idle because `at - 0` already exceeded idleMs. */
  var lastProgress = 0;
  var now = function () { return settings.now ? settings.now() : Date.now(); };
  lastProgress = now();
  var pushSample = function (cum, occ, at) {
    var delta = cumulative === null ? 0 : Math.max(0, cum - cumulative);
    cumulative = cum;
    if (typeof occ === "number" && isFinite(occ) && occ >= 0) occupancy = clamp(occ, 0, 1);
    samples.push({ at: at, delta: delta });
    while (samples.length && at - samples[0].at > windowMs) samples.shift();
    if (delta > 0) {
      lastProgress = at;
      if (settings.onProgress) settings.onProgress();
    }
  };
  var rate = function (at) {
    var span = windowMs / 1000;
    var total = 0;
    for (var i = 0; i < samples.length; i++) total += samples[i].delta;
    return total / span;
  };
  var streaming = function (at) {
    return at - lastProgress < 2500;
  };
  var evaluate = function (at) {
    var r = rate(at);
    var idle = at - lastProgress > idleMs;
    var mult;
    if (idle) mult = 0.35;
    else mult = clamp(0.6 + r / 14, 0.6, 1.4);
    if (occupancy > 0.75) mult *= 1.3;
    smoothed += (mult - smoothed) * 0.25;
    return { mult: smoothed, rate: r, occupancy: occupancy, streaming: streaming(at), idle: idle };
  };
  return {
    reset: function (cum, occ) {
      samples.length = 0;
      cumulative = typeof cum === "number" ? cum : null;
      occupancy = typeof occ === "number" ? clamp(occ, 0, 1) : 0;
      lastProgress = now();
    },
    update: function (cum, occ, at) { pushSample(cum, occ, at || now()); },
    poll: function (cum, occ) {
      var at = now();
      pushSample(cum, occ, at);
      return evaluate(at);
    },
    evaluate: function () { return evaluate(now()); },
    state: function () { return { cumulative: cumulative, occupancy: occupancy }; }
  };
}

/* ---------- wind field — two cheap noise channels give every particle its own drift ---------- */

function createWindField() {
  var phase = Math.random() * 1000;
  var noise = function (x, y) {
    var v = Math.sin(x * 1.37 + phase) * 0.5 + Math.sin(y * 0.91 - phase * 0.7) * 0.3 + Math.sin((x + y) * 0.53 + phase * 0.3) * 0.2;
    return v;
  };
  return {
    sample: function (x, y, t) {
      return {
        x: noise(x * 0.004 + t * 0.06, y * 0.004) * 1.4,
        y: noise(x * 0.003, y * 0.003 + t * 0.05) * 0.6
      };
    }
  };
}

/* ---------- sprites — each season shape is baked once per layer and reused via drawImage ---------- */

function densityFor(level, rgb) {
  var match = /^#([0-9a-f]{6})$/i.exec(rgb);
  if (!match) return rgb;
  var n = parseInt(match[1], 16);
  var r = Math.round(((n >> 16) & 255) * level);
  var g = Math.round(((n >> 8) & 255) * level);
  var b = Math.round((n & 255) * level);
  return "rgb(" + r + "," + g + "," + b + ")";
}

function createSpriteCanvas(size) {
  var canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function drawBlossom(context, size, palette) {
  var cx = size / 2;
  var r = size * 0.3;
  context.fillStyle = palette.body;
  for (var i = 0; i < 5; i++) {
    var angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    context.beginPath();
    context.arc(cx + Math.cos(angle) * r * 0.62, cx + Math.sin(angle) * r * 0.62, r * 0.55, 0, Math.PI * 2);
    context.fill();
  }
  context.fillStyle = palette.accent;
  context.beginPath();
  context.arc(cx, cx, r * 0.34, 0, Math.PI * 2);
  context.fill();
}

function drawPetal(context, size, palette) {
  var cx = size / 2;
  context.fillStyle = palette.body;
  context.beginPath();
  context.moveTo(cx, size * 0.18);
  context.bezierCurveTo(size * 0.82, size * 0.34, size * 0.72, size * 0.84, cx, size * 0.9);
  context.bezierCurveTo(size * 0.28, size * 0.84, size * 0.18, size * 0.34, cx, size * 0.18);
  context.fill();
  context.fillStyle = palette.edge;
  context.beginPath();
  context.ellipse(cx, size * 0.2, size * 0.1, size * 0.06, 0, 0, Math.PI * 2);
  context.fill();
}

/* A maple leaf drawn from an EXPLICIT outline: eleven points hand-placed in
   unit space (0..1 with the stem at the bottom), then mirrored. Five sharp
   tips with deep notches between them is the whole trick — the previous
   fan-of-arcs version read as a flower. Points go clockwise from the tip. */
function drawLeaf(context, size, palette) {
  var cx = size / 2;
  var top = size * 0.04;
  var h = size * 0.74;   /* blade height */
  var w = size * 0.92;   /* blade width  */
  /* Tips: big centre tip, two big side tips, two small lower tips. */
  var outline = [
    /* centre tip */
    [0.500, 0.00],
    /* right side of centre lobe: notch then side tip */
    [0.615, 0.115], [0.645, 0.185],
    [0.860, 0.235],
    /* notch between side and lower-right lobes */
    [0.720, 0.400],
    /* lower-right tip */
    [0.870, 0.560],
    /* bottom curves into the stem base */
    [0.620, 0.720], [0.500, 0.760],
    /* mirror of the right side on the left */
    [0.380, 0.720], [0.130, 0.560],
    [0.280, 0.400], [0.140, 0.235],
    [0.355, 0.185], [0.385, 0.115]
  ];
  context.fillStyle = palette.body;
  context.beginPath();
  for (var i = 0; i < outline.length; i++) {
    var px = cx + (outline[i][0] - 0.5) * w;
    var py = top + outline[i][1] * h;
    if (i === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  }
  context.closePath();
  context.fill();

  /* Slight inner shading: a smaller copy in the accent colour, drawn over
     the base so the blade has depth instead of a single flat tone. */
  context.fillStyle = palette.edge;
  context.globalAlpha = 0.35;
  context.beginPath();
  for (var j = 0; j < outline.length; j++) {
    var qx = cx + (outline[j][0] - 0.5) * w * 0.86;
    var qy = top + (outline[j][1] * h) * 0.9 + h * 0.04;
    if (j === 0) context.moveTo(qx, qy);
    else context.lineTo(qx, qy);
  }
  context.closePath();
  context.fill();
  context.globalAlpha = 1;

  /* veins radiating from the stem junction to the five tips */
  context.strokeStyle = palette.edge;
  context.lineWidth = Math.max(0.5, size * 0.024);
  context.lineCap = 'round';
  var tipIdx = [0, 3, 5, 9, 12];
  for (var v = 0; v < tipIdx.length; v++) {
    var t = outline[tipIdx[v]];
    context.beginPath();
    context.moveTo(cx, top + h * 0.72);
    context.lineTo(cx + (t[0] - 0.5) * w * 0.82, top + t[1] * h * 0.88);
    context.stroke();
  }

  /* stem */
  context.strokeStyle = palette.edge;
  context.lineWidth = Math.max(0.7, size * 0.04);
  context.beginPath();
  context.moveTo(cx, top + h * 0.72);
  context.lineTo(cx, top + h * 0.98);
  context.stroke();
}
/* A single firefly: a soft halo, a bright core, and a dimmer trailing
   glow. The halo is what makes it read as light rather than a dot. */
function drawGlow(context, size, palette) {
  var cx = size / 2;
  var r = size * 0.5;
  /* outer halo: wide and very faint */
  var halo = context.createRadialGradient(cx, cx, 0, cx, cx, r);
  halo.addColorStop(0, palette.accent);
  halo.addColorStop(0.22, palette.body);
  /* mid stop matches the season palette: lime for dark, amber for light */
  halo.addColorStop(0.55, dark ? 'rgba(198,242,107,0.16)' : 'rgba(232,166,60,0.20)');
  halo.addColorStop(1, dark ? 'rgba(198,242,107,0)' : 'rgba(232,166,60,0)');
  context.fillStyle = halo;
  context.beginPath();
  context.arc(cx, cx, r, 0, Math.PI * 2);
  context.fill();
  /* hot core */
  var core = context.createRadialGradient(cx, cx, 0, cx, cx, r * 0.2);
  core.addColorStop(0, '#FFFFFF');
  core.addColorStop(0.6, palette.accent);
  core.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = core;
  context.beginPath();
  context.arc(cx, cx, r * 0.2, 0, Math.PI * 2);
  context.fill();
}
function drawSpark(context, size, palette) {
  var cx = size / 2;
  var gradient = context.createRadialGradient(cx, cx, 0, cx, cx, cx);
  gradient.addColorStop(0, "#FFFFFF");
  gradient.addColorStop(0.4, palette.accent);
  gradient.addColorStop(1, palette.body);
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(cx, cx, cx * 0.9, 0, Math.PI * 2);
  context.fill();
}

/* Six-fold dendrite: a spine per arm plus two side branches, which is what
   makes a flake read as a snowflake rather than a star or a dot. */
function drawSnowflake(context, size, palette) {
  var cx = size / 2;
  var r = size * 0.46;
  var line = Math.max(0.6, size * 0.035);
  context.strokeStyle = palette.body;
  context.lineWidth = line;
  context.lineCap = "round";
  for (var i = 0; i < 6; i++) {
    var angle = (Math.PI * i) / 3;
    var dx = Math.cos(angle);
    var dy = Math.sin(angle);
    context.beginPath();
    context.moveTo(cx, cx);
    context.lineTo(cx + dx * r, cx + dy * r);
    context.stroke();
    /* two side branchlets at 60 degrees, at 55% and 80% along the arm */
    for (var b = 0; b < 2; b++) {
      var at = r * (b === 0 ? 0.55 : 0.8);
      var bx = cx + dx * at;
      var by = cx + dy * at;
      var len = r * 0.26;
      for (var s = -1; s <= 1; s += 2) {
        var a2 = angle + s * 0.95;
        context.beginPath();
        context.moveTo(bx, by);
        context.lineTo(bx + Math.cos(a2) * len, by + Math.sin(a2) * len);
        context.stroke();
      }
    }
  }
  context.fillStyle = palette.accent;
  context.beginPath();
  context.arc(cx, cx, Math.max(0.6, size * 0.055), 0, Math.PI * 2);
  context.fill();
}

/* A smaller, thinner variant: young frost crystals caught mid-fall. */
function drawSnowNeedle(context, size, palette) {
  var cx = size / 2;
  var r = size * 0.44;
  context.strokeStyle = palette.body;
  context.lineWidth = Math.max(0.5, size * 0.03);
  context.lineCap = "round";
  for (var i = 0; i < 3; i++) {
    var angle = (Math.PI * i) / 3;
    context.beginPath();
    context.moveTo(cx - Math.cos(angle) * r, cx - Math.sin(angle) * r);
    context.lineTo(cx + Math.cos(angle) * r, cx + Math.sin(angle) * r);
    context.stroke();
  }
}

var SHAPES = {
  spring: [
    { id: "blossom", draw: drawBlossom, width: 0.7, weight: 2 },
    { id: "petal", draw: drawPetal, width: 1, weight: 6 }
  ],
  summer: [
    { id: "glow", draw: drawGlow, width: 0.5, weight: 4 },
    { id: "pollen", draw: drawSpark, width: 0.9, weight: 4 }
  ],
  autumn: [
    { id: "leaf", draw: drawLeaf, width: 1, weight: 7 },
    { id: "leafTip", draw: drawLeaf, width: 0.55, weight: 3 }
  ],
  /* Winter is crystalline only: a six-fold dendrite and a thinner needle
     crystal. No round blobs — a falling flake is an ice crystal. */
  winter: [
    { id: "dendrite", draw: drawSnowflake, width: 0.66, weight: 7 },
    { id: "needle", draw: drawSnowNeedle, width: 0.7, weight: 3 }
  ]
};

function createSpriteSheet() {
  var cache = {};
  var maxDim = { far: 8, mid: 16 };
  return function spriteFor(season, layer, shapeIndex, dark) {
    var key = season + "|" + layer + "|" + shapeIndex + "|" + (dark ? "d" : "l");
    var cached = cache[key];
    if (cached) return cached;
    var palette = PALETTES[season][dark ? "dark" : "light"];
    var shape = SHAPES[season][shapeIndex];
    var dim = maxDim[layer];
    var canvas = createSpriteCanvas(dim);
    var context = canvas.getContext("2d");
    var size = dim;
    context.clearRect(0, 0, dim, dim);
    try { shape.draw(context, size, palette); } catch (error) { context.fillStyle = palette.body; context.fillRect(size * 0.3, size * 0.3, size * 0.4, size * 0.4); }
    cached = canvas;
    cache[key] = cached;
    return cached;
  };
}

/* ---------- particle pool ---------- */

function pickShape(season) {
  var shapes = SHAPES[season];
  var total = 0;
  for (var i = 0; i < shapes.length; i++) total += shapes[i].weight;
  var roll = Math.random() * total;
  for (var k = 0; k < shapes.length; k++) {
    roll -= shapes[k].weight;
    if (roll <= 0) return k;
  }
  return 0;
}

/* Base opacity per season and layer. Tuned so particles never compete with
   text: winter and autumn are the most restrained, summer the faintest. */
/* Opacity per scheme: light backgrounds wash particles out, so light mode
   runs HIGHER alpha than dark mode for the same season. */
var ALPHA_BY_SEASON = {
  winter: { light: { far: 0.40, mid: 0.55 }, dark: { far: 0.30, mid: 0.42 } },
  /* Autumn's alpha was not the lowest, yet its particles still read as the
     heaviest because the body colour was the darkest. With the brighter body
     solved above, alpha drops a notch so the composited result matches the
     other three seasons instead of overshooting them. */
  /* Dark mode overshoots if it inherits the light-mode bump: the brighter body
     emits much more against a near-black page, so its alpha stays close to the
     original 0.38 to land in the middle of the pack instead of above it. */
  autumn: { light: { far: 0.32, mid: 0.45 }, dark: { far: 0.24, mid: 0.36 } },
  spring: { light: { far: 0.44, mid: 0.58 }, dark: { far: 0.34, mid: 0.48 } },
  summer: { light: { far: 0.28, mid: 0.42 }, dark: { far: 0.20, mid: 0.32 } }
};
var ALPHA_SPREAD = { winter: 0.16, autumn: 0.14, spring: 0.18, summer: 0.14 };

/* Per-season lookups. Every season owns its own values; there is no global
   fallback to consult, so what the panel shows for 冬季 is exactly what the
   renderer applies when 冬季 is active. */
function effectiveDensity(season, config) {
  return seasonValue(config, season, "Density", 1);
}
function effectiveOpacity(season, config) {
  return seasonValue(config, season, "Opacity", 1);
}
function effectiveSize(season, config) {
  return seasonValue(config, season, "Size", 1);
}
function effectiveSpeed(season, config) {
  return seasonValue(config, season, "Speed", 1);
}
function effectiveSway(season, config) {
  return seasonValue(config, season, "Sway", 100);
}
function effectiveClearing(season, config, key) {
  /* key is the capitalised suffix: 'PileSpeed' | 'ClearAt' | 'ActorSpeed' */
  return seasonValue(config, season, key, 1);
}
function effectiveFlag(season, config, key) {
  var value = config && config[season + key];
  return typeof value === "boolean" ? value : true;
}

function createParticle(width, height, season, layer, fresh, dark, opacityScale, sizeScale) {
  var sizeRange = LAYER_SIZE[layer];
  var spread = Math.random();
  var scheme = ALPHA_BY_SEASON[season][dark ? 'dark' : 'light'] || {};
  var baseAlpha = (scheme[layer] !== undefined ? scheme[layer] : 0.5) * (opacityScale || 1);
  var scale = sizeScale || 1;
  return {
    layer: layer,
    shape: pickShape(season),
    x: Math.random() * width,
    y: -Math.random() * height * 0.55,
    warm: 1,
    size: (sizeRange.min + Math.random() * (sizeRange.max - sizeRange.min)) * scale,
    speed: 0.6 + Math.random() * 0.8,
    drift: 0.6 + Math.random() * 0.9,
    phase: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 1.6,
    angle: Math.random() * Math.PI * 2,
    alpha: baseAlpha + spread * ALPHA_SPREAD[season],
    wobble: Math.random()
  };
}

function resetParticle(particle, width, height, season, layer, fresh, dark, opacityScale, sizeScale) {
  var sizeRange = LAYER_SIZE[layer];
  particle.layer = layer;
  particle.shape = pickShape(season);
  /* Re-derive opacity: a recycled particle must pick up the CURRENT season's
     level, not the one it was born with. opacityScale is the user's master
     transparency slider. */
  var scheme = ALPHA_BY_SEASON[season][dark ? 'dark' : 'light'] || {};
  var base = scheme[layer];
  particle.alpha = ((base === undefined ? 0.5 : base) + Math.random() * ALPHA_SPREAD[season]) * (opacityScale || 1);
  particle.x = Math.random() * width;
  particle.y = -10 - Math.random() * 40;
  particle.warm = 0;
  particle.size = (sizeRange.min + Math.random() * (sizeRange.max - sizeRange.min)) * (sizeScale || 1);
  particle.speed = 0.6 + Math.random() * 0.8;
  particle.drift = 0.6 + Math.random() * 0.9;
  particle.phase = Math.random() * Math.PI * 2;
  particle.spin = (Math.random() - 0.5) * 1.6;
  particle.angle = Math.random() * Math.PI * 2;
  particle.wobble = Math.random();
}

function createPool() {
  var particles = [];
  var restingFireflies = [];
  return {
    list: particles,
    size: function () { return particles.length; },
    ensure: function (counts, season, width, height, dark, opacityScale, sizeScale) {
      /* Splash motes are transient: they own a lifetime and are never counted
         against the ambient budget, or the trim below would delete them in the
         same frame they were created. */
      for (var i = 0; i < LAYER_IDS.length; i++) {
        var layer = LAYER_IDS[i];
        /* `counts` already carries every density multiplier. Multiplying here
           as well made the density slider quadratic (2.5x -> 6.25x) and let
           the pool grow past the season's MaxParticles cap. */
        var want = Math.round(counts[layer] || 0);
        var have = 0;
        for (var j = 0; j < particles.length; j++) {
          if (particles[j].layer === layer && !particles[j].splash) have++;
        }
        while (have < want) { particles.push(createParticle(width, height, season, layer, false, dark, opacityScale, sizeScale)); have++; }
        while (have > want) {
          for (var k = particles.length - 1; k >= 0; k--) {
            if (particles[k].layer === layer && !particles[k].splash) { particles.splice(k, 1); break; }
          }
          have--;
        }
      }
    },
    /** Age transient motes; returns nothing, callers read the list directly. */
    age: function (deltaSeconds) {
      for (var i = particles.length - 1; i >= 0; i--) {
        var p = particles[i];
        if (!p.splash) continue;
        p.ttl -= deltaSeconds;
        if (p.ttl <= 0) particles.splice(i, 1);
      }
    },
    /* Reseason also updates the per-season size/opacity of particles that are
       already in flight — otherwise switching 冬 → 春 kept winter-sized particles
       until each one happened to wrap around. */
    reseason: function (season, dark, opacityScale, sizeScale) {
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.shape = pickShape(season);
        if (dark !== undefined) {
          var scheme = ALPHA_BY_SEASON[season][dark ? 'dark' : 'light'] || {};
          var base = scheme[p.layer];
          p.alpha = ((base === undefined ? 0.5 : base) + Math.random() * ALPHA_SPREAD[season]) * (opacityScale || 1);
        }
        if (sizeScale > 0) {
          var range = LAYER_SIZE[p.layer];
          p.size = (range.min + Math.random() * (range.max - range.min)) * sizeScale;
        }
      }
    },
    /* Record a firefly that landed on the floor. It blinks there until swept
       or until the season changes. Capped so the floor never fills solid. */
    restFirefly: function (x, h) {
      if (restingFireflies.length >= 60) return;
      restingFireflies.push({
        x: x,
        y: h - 4 - Math.random() * 3,
        phase: Math.random() * Math.PI * 2,
        rate: 2.2 + Math.random() * 2.5,
        swept: false,
        scatterVX: 0,
        scatterVY: 0
      });
    },
    clearRestingFireflies: function () { restingFireflies.length = 0; },
    restingFireflies: restingFireflies,
    /* A keystroke releases flakes across the WHOLE composer edge, uniformly,
       not a clump at its centre. They behave like real flakes: they fall,
       land and join the pile. */
    splash: function (left, right, topY, season, layer, amount, dark, opacityScale, sizeScale) {
      var span = Math.max(1, right - left);
      for (var i = 0; i < amount; i++) {
        var p = createParticle(1, 1, season, layer, true, dark, opacityScale, sizeScale);
        p.x = left + ((i + Math.random()) / amount) * span;
        p.y = topY - Math.random() * 26;
        p.speed = 1.3 + Math.random() * 0.9;
        p.splash = true;
        p.ttl = 2.4 + Math.random() * 1.2;
        p.size = p.size * 1.15;
        particles.push(p);
      }
    }
  };
}

/* ---------- clipped composition: safe area and dialog avoidance ---------- */

var textBand = { top: 0.2, bottom: 0.72, left: 0.14, right: 0.86, feather: 0.14 };

function updateTextBand(element) {
  if (!element) return;
  var rect = element.getBoundingClientRect();
  if (rect.width < 80 || rect.height < 80) return;
  var vw = Math.max(1, window.innerWidth);
  var vh = Math.max(1, window.innerHeight);
  textBand.top = clamp(rect.top / vh, 0, 1);
  textBand.bottom = clamp(rect.bottom / vh, 0, 1);
  textBand.left = clamp(rect.left / vw, 0, 1);
  textBand.right = clamp(rect.right / vw, 0, 1);
}

function paintSafeArea(context, width, height, strength) {
  if (strength <= 0) return;
  var cx = ((textBand.left + textBand.right) / 2) * width;
  var cy = ((textBand.top + textBand.bottom) / 2) * height;
  var innerW = Math.max(60, (textBand.right - textBand.left) * width);
  var innerH = Math.max(60, (textBand.bottom - textBand.top) * height);
  var outerW = innerW + Math.max(120, width * textBand.feather);
  var outerH = innerH + Math.max(120, height * textBand.feather);
  var gradient = context.createRadialGradient(cx, cy, Math.min(innerW, innerH) * 0.32, cx, cy, Math.max(outerW, outerH) * 0.62);
  gradient.addColorStop(0, "rgba(0,0,0," + clamp(strength, 0, 1).toFixed(3) + ")");
  gradient.addColorStop(0.62, "rgba(0,0,0," + (clamp(strength, 0, 1) * 0.55).toFixed(3) + ")");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.save();
  context.globalCompositeOperation = "destination-out";
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  context.restore();
}

function paintOcclusion(context, rects, feather) {
  if (!rects || !rects.length) return;
  context.save();
  context.globalCompositeOperation = "destination-out";
  for (var i = 0; i < rects.length; i++) {
    var r = rects[i];
    var grow = feather;
    var gradientX = context.createLinearGradient(r.x - grow, 0, r.x + r.width + grow, 0);
    gradientX.addColorStop(0, "rgba(0,0,0,0)");
    gradientX.addColorStop(0.12, "rgba(0,0,0,1)");
    gradientX.addColorStop(0.88, "rgba(0,0,0,1)");
    gradientX.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = gradientX;
    context.fillRect(r.x - grow, r.y, r.width + grow * 2, r.height);
  }
  context.restore();
}

/* The clip rectangle for scope "conversation", in canvas CSS pixels, or null
   when the column cannot be measured. A missing target, a detached node or a
   degenerate rect all fall back to the full viewport: clipping to an empty
   rect would silently blank the whole effect, which reads as a bug. */
function conversationClip(element, width, height) {
  if (!element || typeof element.getBoundingClientRect !== "function") return null;
  if (element.isConnected === false) return null;
  var rect = element.getBoundingClientRect();
  if (!rect || rect.width < 80 || rect.height < 80) return null;
  var left = Math.max(0, rect.left);
  var top = Math.max(0, rect.top);
  var right = Math.min(width, rect.right);
  var bottom = Math.min(height, rect.bottom);
  if (right - left < 80 || bottom - top < 80) return null;
  return { left: left, top: top, width: right - left, height: bottom - top };
}

/* ---------- renderer ---------- */

function createRenderer(options) {
  var canvas = options.canvas;
  var context = canvas.getContext("2d", { alpha: true });
  var spriteFor = createSpriteSheet();
  var pool = createPool();
  /* config is refreshed by setConfig; getConfig is only the initial snapshot. */
  var config = normalizeConfig(options.getConfig ? options.getConfig() : {});
  var season = "winter";
  var dark = false;
  var width = 8;
  var height = 8;
  var dpr = 1;
  /* False until the first real measurement lands. Particles must never be
     distributed across the placeholder 8px width. */
  var measured = false;
  var frame = 0;
  var lastTime = 0;
  var lastCounts = { far: 0, mid: 0 };
  var reduced = false;
  var level = 0;
  var slowSince = 0;
  var running = false;
  var windField = createWindField();

  var onFrame = options.onFrame;
  var probe = createOverlayProbe({ canvas: canvas });
  var textTarget = options.getTextTarget ? options.getTextTarget() : null;
  var textTimer = 0;
  /* "conversation" scope clips every drawn layer to the reading column. The
     rectangle is refreshed on the same 400ms cadence as the text band instead
     of per frame: getBoundingClientRect on every draw would force a layout
     read 60 times a second for a value that only moves on resize or navigation. */
  var clipRect = null;
  /* Live pointer: sweeping it across the pile pushes material aside. */
  var pointer = { x: -9999, y: -9999, active: false, lastX: -9999, speed: 0 };
  /* ---------- granular pile: a height field with angle-of-repose relaxation ----------

  /* A pile is not a painted band. It is a height field resolving the floor at
     PILE_CELL px, plus a lit surface. Material lands at the impact column and
     then SLIDES until no slope exceeds the material's angle of repose — that
     relaxation is what makes heaps read as heaps instead of a stripe. */
  var PILE_CELL = 2;
  var PILE_SPEC = {
    /* talus: max height difference allowed between adjacent columns,
       in units of height-per-cell. snow holds steep (0.85), leaves slide
       flat (0.45), petals flatter still, summer motes barely pile. */
    /* gain is how fast one landing particle raises the drift. Kept gentle on
       purpose: accumulation should read as slow, ambient growth.
       clearAt is the TOTAL deposited volume (sum of column heights) that counts
       as "full" and brings the season's clearing actor out. Sized for a long
       session — roughly a quarter of an hour of continuous snowfall. */
    winter: { min: 4, max: 72, gain: 2.6, talus: 0.85, lit: 0.95, grain: 0.5, clearAt: 1800 },
    autumn: { min: 2, max: 46, gain: 2.2, talus: 0.42, lit: 0.8, grain: 0.9, clearAt: 1500 },
    spring: { min: 1.5, max: 34, gain: 1.8, talus: 0.36, lit: 0.65, grain: 0.85, clearAt: 1300 },
    summer: { min: 1, max: 18, gain: 1.2, talus: 0.3, lit: 0.5, grain: 0.7, clearAt: 1000 }
  };
  var pileHeights = [];
  var pileRest = [];
  var PILE_REST_MAX = 1400;
  /* The pile is permanent: nothing melts and nothing decays. Only a sweep or a
     clearing event removes it. When the drift reaches its season's clearAt
     height, a clearing event fires (see the actors below). */
  var clearArmed = true;

  var pileSpec = function () {
    return PILE_SPEC[season] || PILE_SPEC.winter;
  };

  var syncPile = function () {
    var want = Math.max(16, Math.ceil(width / PILE_CELL));
    if (pileHeights.length === want) return;
    /* Resize by remapping instead of zeroing, so a window resize does not throw
       away the session's accumulated drift. */
    var next = new Array(want);
    var prev = pileHeights.length;
    for (var i = 0; i < want; i++) {
      next[i] = prev === 0 ? 0 : pileHeights[Math.min(prev - 1, Math.round(i * prev / want))];
    }
    pileHeights = next;
  };

  var pileBaseline = function () {
    var spec = pileSpec();
    /* Keep the original shallow baseline. Feeding the cumulative token total
       into this height made the baseline jump from min to near max as soon as
       the flow bridge became active, which lifted the drift into the composer.
       Token flow belongs to the particle-density multiplier, not pile height. */
    return spec.min;
  };

  /* Read the pile's current surface height (px) at a horizontal position,
     interpolating between cells so a falling flake lands on the slope, not
     on a staircase. */
  var pileHeightAt = function (x) {
    if (pileHeights.length === 0) return 0;
    var t = x / PILE_CELL;
    var i0 = Math.floor(t);
    if (i0 < 0) return pileHeights[0];
    if (i0 >= pileHeights.length - 1) return pileHeights[pileHeights.length - 1];
    var frac = t - i0;
    return pileHeights[i0] * (1 - frac) + pileHeights[i0 + 1] * frac;
  };

  /* Angle-of-repose relaxation: material above the talus slope slides to the
     neighbour. A few passes per frame converge without any allocation. */
  var relaxPile = function () {
    var spec = pileSpec();
    var limit = spec.talus;
    var n = pileHeights.length;
    for (var pass = 0; pass < 3; pass++) {
      var moved = false;
      for (var i = 0; i < n - 1; i++) {
        var diff = pileHeights[i] - pileHeights[i + 1];
        if (diff > limit) {
          var slide = (diff - limit) * 0.5;
          pileHeights[i] -= slide;
          pileHeights[i + 1] += slide;
          moved = true;
        } else if (diff < -limit) {
          var slide2 = (-diff - limit) * 0.5;
          pileHeights[i] += slide2;
          pileHeights[i + 1] -= slide2;
          moved = true;
        }
      }
      if (!moved) break;
    }
  };

  /* Land one particle. Every season keeps the resting body so the pile is drawn
     from real shapes — leaves, petals and now ice crystals — rather than a
     silhouette. Crystals lie flatter and smaller than leaves do. */
  var deposit = function (x, size, shapeIndex, particleAlpha) {
    if (pileHeights.length === 0) return false;
    var spec = pileSpec();
    var gain = spec.gain * effectiveClearing(season, config, 'PileSpeed');
    var idx = Math.max(0, Math.min(pileHeights.length - 1, Math.floor(x / PILE_CELL)));
    pileHeights[idx] = Math.min(spec.max, pileHeights[idx] + size * gain);
    relaxPile();
    var crystal = season === "winter";
    pileRest.push({
      x: x,
      h: pileHeights[idx],
      /* Crystals are small and settle nearly flat; leaves keep a tilt. */
      size: crystal ? size * 1.05 : size * 1.5,
      angle: crystal ? (Math.random() - 0.5) * 0.5 : (Math.random() - 0.5) * 1.1,
      shape: shapeIndex,
      alpha: (particleAlpha || 0.8) * (crystal ? 0.75 : 0.9),
      tint: 0.82 + Math.random() * 0.3,
      crystal: crystal
    });
    if (pileRest.length > PILE_REST_MAX) pileRest.splice(0, pileRest.length - PILE_REST_MAX);
    return true;
  };

  /* Draw the pile: mass silhouette from the height field, then material-
     specific surface. Snow gets a lit crest, a shaded base and grain; leaves
     and petals get their actual sprites stacked at rest. Summer skips this
     entirely: its motes float, they don't pile into a solid band. */
  var drawPile = function (timeSeconds) {
    if (pileHeights.length === 0 || season === "summer") return;
    /* Accumulation off hides the drift too: deposits stop AND the existing
       pile vanishes, so the toggle reads as an on/off rather than only
       freezing new growth. */
    if (!effectiveFlag(season, config, "Accumulation")) return;
    var spec = pileSpec();
    var palette = PALETTES[season][dark ? "dark" : "light"];
    var baseline = pileBaseline();
    var n = pileHeights.length;
    var surface = new Array(n);
    for (var i = 0; i < n; i++) {
      /* Baseline lifts the whole profile; a slow swell keeps the crest alive. */
      var swell = Math.sin(i * 0.31 + timeSeconds * 0.2) * 0.5;
      surface[i] = pileHeights[i] + baseline + swell;
    }
    context.save();

    /* 1. Mass: the piled body. Snow is drawn as a dense grain field rather
       than a flat fill, so the pile reads as compacted crystals. */
    context.beginPath();
    context.moveTo(-4, height + 2);
    for (var a = 0; a < n; a++) context.lineTo(a * PILE_CELL, height - Math.max(0, surface[a]));
    context.lineTo(width + 4, height + 2);
    context.closePath();
    var body = context.createLinearGradient(0, height - spec.max - baseline, 0, height);
    body.addColorStop(0, palette.accent);
    body.addColorStop(0.3, palette.body);
    body.addColorStop(1, palette.edge);
    /* Light mode: a white background washes the pile out, so it runs a bit
       more opaque than dark mode. */
    context.globalAlpha = dark ? spec.lit : Math.min(1, spec.lit * 1.12);
    context.fillStyle = body;
    context.fill();

    /* 1b. Crystal grain INSIDE the body: many small facets, densest near the
        crest where the snow is loose, fading into the compacted base. This
        is what separates a snow heap from a painted band. */
    if (season === "winter") {
      var facets = Math.round(n * 0.55);
      for (var f = 0; f < facets; f++) {
        var fi = (f * 2654435761) % n;
        var fh = surface[fi];
        if (fh < 2) continue;
        /* deterministic pseudo-random depth into the pile */
        var depth = ((f * 1103515245 + 12345) % 1000) / 1000;
        var fy = height - fh * (0.06 + depth * 0.92);
        var fx = fi * PILE_CELL + (((f * 7) % 3) - 1);
        var sz = 0.7 + ((f * 31) % 3) * 0.35;
        context.globalAlpha = (dark ? 0.30 : 0.26) * (1 - depth * 0.55);
        context.fillStyle = depth < 0.4 ? palette.accent : palette.edge;
        context.beginPath();
        context.arc(fx, fy, sz / 2, 0, Math.PI * 2);
        context.fill();
      }
    }

    /* 2. Contact shadow: the floor tightens where the pile meets it. */
    var shade = context.createLinearGradient(0, height - 14, 0, height);
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(1, dark ? "rgba(0,0,0,0.45)" : "rgba(0,0,0,0.22)");
    context.globalAlpha = 1;
    context.fillStyle = shade;
    context.fill();

    /* 3. Lit crest: one bright line along the top of the material. */
    context.globalAlpha = dark ? 0.6 : 0.82;
    context.strokeStyle = palette.accent;
    context.lineWidth = 1.2;
    context.beginPath();
    for (var b = 0; b < n; b++) {
      var px = b * PILE_CELL;
      var py = height - Math.max(0, surface[b]);
      if (b === 0) context.moveTo(px, py); else context.lineTo(px, py);
    }
    context.stroke();

    /* 4. Loose crystals standing proud of the crest: the fluffy fringe that
        shows the surface is granular, not a smooth skin. */
    if (season === "winter") {
      context.lineWidth = 0.8;
      for (var c2 = 0; c2 < n; c2 += 2) {
        var ch = surface[c2];
        if (ch < 2) continue;
        /* pseudo-random: only a third of the columns sprout a crystal */
        if ((c2 * 2654435761) % 3 !== 0) continue;
        var cxp = c2 * PILE_CELL;
        var cyp = height - ch;
        var rr = 1.4 + ((c2 * 13) % 5) * 0.4;
        context.globalAlpha = dark ? 0.55 : 0.48;
        context.strokeStyle = palette.accent;
        for (var sp = 0; sp < 3; sp++) {
          var ang = (Math.PI * sp) / 3 + 0.4;
          context.beginPath();
          context.moveTo(cxp - Math.cos(ang) * rr, cyp - Math.sin(ang) * rr);
          context.lineTo(cxp + Math.cos(ang) * rr, cyp + Math.sin(ang) * rr);
          context.stroke();
        }
      }
    }

    /* 5. Material litter: real sprites lying on the surface — leaves, petals
        and, in winter, the ice crystals that landed. */
    if (pileRest.length > 0) {
      context.globalAlpha = 1;
      for (var r = 0; r < pileRest.length; r++) {
        var item = pileRest[r];
        var sprite = spriteFor(season, "mid", item.shape % SHAPES[season].length, dark);
        var restY = height - item.h - baseline * 0.85 - 1;
        context.save();
        context.translate(item.x, restY);
        context.rotate(item.angle);
        context.globalAlpha = clamp(item.alpha, 0, 1);
        /* A crystal settles squashed: flatten it slightly so it reads as
           lying on the surface rather than standing in the pile. */
        if (item.crystal) context.scale(1, 0.62);
        context.drawImage(sprite, -item.size / 2, -item.size / 2, item.size, item.size);
        context.restore();
      }
    }
    context.restore();
  };

  /* Sweeping: while the pointer moves horizontally through the pile band, the
     material it passes is pushed along the direction of travel. Whatever is
     pushed past the screen edge is gone — sweeping the floor clean. */
  var sweepPile = function () {
    if (pileHeights.length === 0 || !pointer.active) return;
    var spec = pileSpec();
    var baseline = pileBaseline();
    /* Only the top of the drift is loose enough to move; the compacted base
       stays put, so sweeping thins the pile without erasing the session. */
    var bandTop = height - baseline - spec.max;
    if (pointer.y < bandTop - 24 || pointer.y > height + 8) return;
    var dx = pointer.x - pointer.lastX;
    if (Math.abs(dx) < 0.5) return;
    /* Cap the impulse so a fast flick does not teleport the whole pile. */
    var dir = dx > 0 ? 1 : -1;
    var reach = 4 + Math.min(8, Math.round(Math.abs(dx) / 3));
    var center = Math.round(pointer.x / PILE_CELL);
    var half = reach;
    /* Rebuild the profile in one pass: each column keeps what is left after the
       swept share is pushed forward. Doing it in place would let one column's
       pushed material be pushed again by the same stroke. */
    var next = pileHeights.slice();
    for (var i = 0; i < pileHeights.length; i++) {
      var dist = Math.abs(i - center);
      if (dist > half) continue;
      /* Strongest right under the cursor, tapering outward. */
      var weight = Math.cos((dist / half) * (Math.PI / 2));
      weight *= weight;
      /* The share that flies off. It is removed from this column outright:
         only the part that lands inside the screen gets added back, so every
         stroke is a net loss — sweeping really does clear the floor. */
      var swept = pileHeights[i] * weight * 0.7;
      if (swept <= 0) continue;
      next[i] -= swept;
      var target = i + dir * Math.max(2, reach >> 1);
      if (target < 0 || target >= pileHeights.length) continue; /* off-screen: gone */
      /* Only 55% of what was flung actually settles downrange. */
      next[target] += swept * 0.55;
    }
    for (var n2 = 0; n2 < next.length; n2++) pileHeights[n2] = Math.max(0, next[n2]);
    relaxPile();
    /* Swept litter follows the same push, and past the edge it is gone. */
    if (pileRest.length > 0) {
      var stepX = dir * Math.max(2, reach);
      var kept = [];
      for (var r = 0; r < pileRest.length; r++) {
        var item = pileRest[r];
        var d = Math.abs(item.x - pointer.x);
        /* Litter near the cursor is shoved along; past the edge it is gone. */
        if (d < half * PILE_CELL * 3 && pointer.y > height - item.h - 40) {
          item.x += stepX * (1 - d / (half * PILE_CELL * 3));
        }
        if (item.x > -10 && item.x < width + 10) kept.push(item);
      }
      pileRest.length = 0;
      for (var k2 = 0; k2 < kept.length; k2++) pileRest.push(kept[k2]);
    }
  };
  /* ---------- clearing actors ----------

  /* When a drift reaches its season's clearAt height, one small actor crosses
     the floor from a random side and clears everything in its path. Each
     season has its own character so the event reads as part of that season
     rather than a generic wipe. */
  var actor = null;

  var checkClearTrigger = function () {
    if (actor !== null || pileHeights.length === 0) return;
    var spec = pileSpec();
    /* Trigger on TOTAL deposited volume. Angle-of-repose relaxation spreads a
       landing grain across hundreds of columns, so neither mean nor peak per
       column tracks "how full is the floor" — the sum does. clearAt is
       calibrated in column-pixels for a full-width drift. */
    var sum = 0;
    for (var i = 0; i < pileHeights.length; i++) sum += pileHeights[i];
    /* Summer has no height drift; its "pile" is the resting fireflies count. */
    if (season === "summer") {
    if (pool.restingFireflies.length < Math.round(55 * effectiveClearing(season, config, 'ClearAt'))) { clearArmed = true; return; }
    } else {
      /* Lower clearAt value = higher threshold, so "low" sweeps less often. */
      if (sum < spec.clearAt * effectiveClearing(season, config, 'ClearAt')) { clearArmed = true; return; }
    }
    if (!clearArmed) return;
    clearArmed = false;
    spawnActor();
  };

  /* Put a clearing actor on the floor, crossing from a random side. Split out
     of checkClearTrigger so the quick popover's "clear now" button can fire
     the same event on demand, with the same actor and the same motion — a
     manual clear should look exactly like the automatic one. */
  var spawnActor = function () {
    var fromLeft = Math.random() < 0.5;
    actor = {
      kind: season,
      x: fromLeft ? -80 : width + 80,
      dir: fromLeft ? 1 : -1,
      speed: 210 * effectiveClearing(season, config, 'ActorSpeed'),
      t: 0,
      phase: Math.random() * Math.PI * 2
    };
  };

  /* Advance an active actor and erase the pile at its contact point. */
  var stepActor = function (deltaSeconds, timeSeconds) {
    if (actor === null) return;
    actor.t += deltaSeconds;
    actor.x += actor.dir * actor.speed * deltaSeconds;
    /* Clear a swath around the actor's contact patch. */
    /* Summer's child has a wide reach (arms up); the wind is broad; the
       snowman's ball and the funnel are compact. */
    var span = actor.kind === "winter" ? 26 : actor.kind === "summer" ? 30 : actor.kind === "spring" ? 30 : 20;
    var center = Math.round(actor.x / PILE_CELL);
    var half = Math.ceil(span / PILE_CELL);
    var cleared = false;
    for (var i = Math.max(0, center - half); i < Math.min(pileHeights.length, center + half); i++) {
      if (pileHeights[i] > 0) { pileHeights[i] = 0; cleared = true; }
    }
    if (cleared && pileRest.length > 0) {
      var kept = [];
      for (var r = 0; r < pileRest.length; r++) {
        if (Math.abs(pileRest[r].x - actor.x) > span) kept.push(pileRest[r]);
      }
      pileRest.length = 0;
      for (var k = 0; k < kept.length; k++) pileRest.push(kept[k]);
    }
    /* Autumn tornado: leaves near the funnel are LIFTED into the vortex and
       spiral upward before being flung clear. This is what makes the funnel
       look like it is taking the pile with it instead of merely erasing it. */
    /* Spring gust: petals ahead of the wind are lifted and carried off along
       the gust direction, with a little rise — a breeze does not drag things
       along the ground, it takes them up and out. */
    if (actor.kind === "spring" && pileRest.length > 0) {
      for (var pg = pileRest.length - 1; pg >= 0; pg--) {
        var petal = pileRest[pg];
        if (!petal.swept && Math.abs(petal.x - actor.x) < 34) {
          petal.swept = true;
          petal.scatterVX = actor.dir * (70 + Math.random() * 70);
          petal.scatterVY = -(34 + Math.random() * 38);
        }
        if (petal.swept) {
          petal.x += petal.scatterVX * deltaSeconds;
          petal.y += petal.scatterVY * deltaSeconds;
          /* buoyant: petals ride the air rather than fall */
          petal.scatterVY -= 10 * deltaSeconds;
          if (petal.y < -40 || petal.x < -40 || petal.x > width + 40) pileRest.splice(pg, 1);
        }
      }
    }
    if (actor.kind === "autumn" && pileRest.length > 0) {
      for (var pl = pileRest.length - 1; pl >= 0; pl--) {
        var leaf = pileRest[pl];
        if (!leaf.swirl && Math.abs(leaf.x - actor.x) < 30) {
          leaf.swirl = {
            angle: Math.random() * Math.PI * 2,
            radius: 4 + Math.random() * 6,
            height: 0,
            spin: 6 + Math.random() * 4,
            rise: 26 + Math.random() * 22
          };
        }
        if (leaf.swirl) {
          var sw = leaf.swirl;
          sw.angle += sw.spin * deltaSeconds;
          sw.height += sw.rise * deltaSeconds;
          sw.radius += 3.4 * deltaSeconds;
          leaf.x = actor.x + Math.cos(sw.angle) * sw.radius;
          leaf.y = (height - 4) - sw.height + Math.sin(sw.angle) * sw.radius * 0.3;
          /* flung clear once it clears the funnel top */
          if (sw.height > 46) {
            leaf.swirl = null;
            leaf.swept = true;
            leaf.scatterVX = actor.dir * (120 + Math.random() * 110);
            leaf.scatterVY = -(30 + Math.random() * 40);
            pileRest.splice(pl, 1);
          }
        }
      }
    }
    /* Summer: a child runs after the fireflies and shoos them off. Nothing is
       captured or spun — a firefly in front of the child is STARTLED: it jolts
       upward and away, then drifts off the top or side. The child never
       touches them, which is the whole point of the gag. */
    if (actor.kind === "summer") {
      for (var g = pool.restingFireflies.length - 1; g >= 0; g--) {
        var ff = pool.restingFireflies[g];
        /* A wider, gentler reach than the old funnel base: the child's arms
           are up, so the shooshing zone is generous. */
        if (!ff.swept && Math.abs(ff.x - actor.x) < 26 && ff.y > height - 90) {
          ff.swept = true;
          ff.startle = 0;
          ff.scatterVX = actor.dir * (28 + Math.random() * 34) + (Math.random() - 0.5) * 30;
          ff.scatterVY = -(46 + Math.random() * 42);
        }
        if (ff.swept) {
          ff.startle = (ff.startle || 0) + deltaSeconds;
          ff.x += ff.scatterVX * deltaSeconds;
          ff.y += ff.scatterVY * deltaSeconds;
          /* Buoyant drift, not gravity: fireflies rise and fade out. */
          ff.scatterVY -= 16 * deltaSeconds;
          if (ff.y < -40 || ff.x < -40 || ff.x > width + 40) pool.restingFireflies.splice(g, 1);
        }
      }
    }
    /* Done once it has crossed the whole floor. */
    var done = actor.dir > 0 ? actor.x > width + 90 : actor.x < -90;
    if (done) {
      actor = null;
      clearArmed = true;
      /* Whatever survived behind it is cleared too: the floor is clean. */
      for (var c = 0; c < pileHeights.length; c++) pileHeights[c] = 0;
      pileRest.length = 0;
      /* Summer: the gust leaves; any fireflies it missed scatter off-screen.
         They are marked swept with outward velocity and removed immediately,
         so the floor reads as fully cleared. */
      if (actor === null) {
        pool.clearRestingFireflies();
      }
    }
  };
  /* Draw the season's clearing actor. */
  var drawActor = function (timeSeconds) {
    if (actor === null) return;
    var a = actor;
    var groundY = height - 4;
    var palette = PALETTES[season][dark ? 'dark' : 'light'];
    /* Summer's tornado hugs the ground: no bob. */
    var bob = a.kind === 'summer' ? 0 : Math.sin(timeSeconds * 9 + a.phase) * 1.6;
    context.save();
    context.translate(a.x, groundY + bob);
    context.scale(a.dir, 1);
    context.globalAlpha = 0.95;

    if (a.kind === 'winter') {
      /* A snowman RUNNING while it rolls a snowball. Two rules shape this:
         its feet stay on the floor line (no floating), and its total height
         is only a little taller than the ball it pushes. The run is a simple
         two-frame bob plus alternating leg swing, which at 60px reads as a
         trot without needing real animation. */
      var snow = dark ? '#eef5ff' : '#ffffff';
      var snowShade = dark ? '#b9cde6' : '#dce8f5';
      var rim = dark ? '#9cbde0' : '#c3d6ea';

      /* Run cycle: legs alternate at ~3.2 Hz, body bobs at twice that. */
      var stride = timeSeconds * 20;
      var legSwing = Math.sin(stride);
      var bob = Math.abs(Math.sin(stride)) * 1.5;

      /* --- geometry: the ball's radius sets everything else --------------- */
      var ballR = 9.5;
      var ballCX = ballR + 1.5;
      var ballCY = -ballR - bob * 0.35;
      /* The snowman sits behind the ball. Its feet are on y=0. */
      var bodyR = 8.2;
      var headR = 5.2;
      var bodyCX = -9.5;
      var bodyCY = -bodyR - bob;
      var headCY = bodyCY - bodyR * 0.82 - headR * 0.72;
      /* Total height (feet to hat) is ~1.35x the ball's diameter: taller than
         the ball, but not by much. */

      /* --- legs: thin twig legs that tick like a trot -------------------- */
      context.strokeStyle = dark ? '#8a6b46' : '#5b3f24';
      context.lineWidth = 1.6;
      context.lineCap = 'round';
      var legY = -bodyR * 0.55 - bob;
      context.beginPath();
      context.moveTo(bodyCX - 2, legY);
      context.lineTo(bodyCX - 2 - legSwing * 3.2, -0.5);
      context.stroke();
      context.beginPath();
      context.moveTo(bodyCX + 2, legY);
      context.lineTo(bodyCX + 2 + legSwing * 3.2, -0.5);
      context.stroke();

      /* --- the snowball it is rolling (drawn over the legs' far end) ------
         One flat colour: a lighter "lit cap" made it read as two balls. The
         spin is shown purely by the rotating seams. The roll rate matches the
         ground speed (v/r), so the seams track the floor contact instead of
         spinning freely. */
      context.save();
      context.translate(ballCX, ballCY);
      context.fillStyle = snow;
      context.beginPath();
      context.arc(0, 0, ballR, 0, Math.PI * 2);
      context.fill();
      /* rolling seams spin with the ball, rate = speed / radius */
      context.save();
      context.rotate(a.t * 5.5);
      context.strokeStyle = rim;
      context.lineWidth = 0.9;
      for (var s = 0; s < 3; s++) {
        var sa = (Math.PI * 2 * s) / 3;
        context.beginPath();
        context.arc(0, 0, ballR * 0.6, sa, sa + 0.7);
        context.stroke();
      }
      /* a small dirt fleck inside so the rotation is obvious */
      context.fillStyle = rim;
      context.globalAlpha = 0.5;
      context.beginPath();
      context.arc(ballR * 0.35, 0, 1.4, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      context.restore();
      context.restore();

      /* --- body ---------------------------------------------------------- */
      context.fillStyle = snowShade;
      context.beginPath();
      context.arc(bodyCX, bodyCY, bodyR, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = snow;
      context.beginPath();
      context.arc(bodyCX - bodyR * 0.16, bodyCY - bodyR * 0.18, bodyR * 0.84, Math.PI * 0.74, Math.PI * 1.9);
      context.closePath();
      context.fill();

      /* --- head ---------------------------------------------------------- */
      context.fillStyle = snowShade;
      context.beginPath();
      context.arc(bodyCX - 0.5, headCY, headR, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = snow;
      context.beginPath();
      context.arc(bodyCX - 0.9, headCY - headR * 0.16, headR * 0.84, Math.PI * 0.74, Math.PI * 1.9);
      context.closePath();
      context.fill();

      /* --- scarf: band at the neck, tail streaming behind the run ------- */
      var neckY = headCY + headR * 0.82;
      context.fillStyle = '#d6445c';
      context.beginPath();
      context.ellipse(bodyCX - 0.5, neckY, headR * 1.15, 1.9, 0, 0, Math.PI * 2);
      context.fill();
      var flap = Math.sin(timeSeconds * 11) * 2.4;
      context.beginPath();
      context.moveTo(bodyCX - headR * 1.3, neckY);
      context.quadraticCurveTo(bodyCX - headR * 3.2, neckY + 3 + flap, bodyCX - headR * 4.1, neckY + 9 + flap);
      context.lineTo(bodyCX - headR * 3.5, neckY + 9.5 + flap);
      context.quadraticCurveTo(bodyCX - headR * 2.9, neckY + 4 + flap, bodyCX - headR * 1.2, neckY + 2.6);
      context.closePath();
      context.fill();

      /* --- hat ------------------------------------------------------------ */
      context.save();
      context.translate(bodyCX - 0.9, headCY - headR * 0.82);
      context.rotate(-0.16);
      context.fillStyle = dark ? '#12131a' : '#2a2c34';
      context.beginPath();
      context.ellipse(0, 0, headR * 1.28, 1.7, 0, 0, Math.PI * 2);
      context.fill();
      context.fillRect(-headR * 0.72, -headR * 1.15, headR * 1.44, headR * 1.15);
      context.fillStyle = '#d6445c';
      context.fillRect(-headR * 0.72, -headR * 0.42, headR * 1.44, 1.5);
      context.restore();

      /* --- face ----------------------------------------------------------- */
      context.fillStyle = dark ? '#0b0b0e' : '#22242a';
      context.beginPath();
      context.arc(bodyCX - headR * 0.42, headCY - headR * 0.12, 0.85, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(bodyCX + headR * 0.34, headCY - headR * 0.16, 0.85, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#f0801e';
      context.beginPath();
      context.moveTo(bodyCX + headR * 0.72, headCY + 0.4);
      context.lineTo(bodyCX + headR * 1.75, headCY + 1.3);
      context.lineTo(bodyCX + headR * 0.72, headCY + 2.1);
      context.closePath();
      context.fill();

      /* --- arms: front arm braces the ball, back arm pumps with the run -- */
      context.strokeStyle = dark ? '#9a7a52' : '#6b4a2a';
      context.lineWidth = 1.5;
      var armY = bodyCY - bodyR * 0.15;
      context.beginPath();
      context.moveTo(bodyCX + bodyR * 0.72, armY);
      context.lineTo(ballCX - ballR * 0.72, ballCY - ballR * 0.5);
      context.stroke();
      var pump = legSwing * 2.6;
      context.beginPath();
      context.moveTo(bodyCX - bodyR * 0.72, armY);
      context.lineTo(bodyCX - bodyR * 1.9, armY - 3 + pump);
      context.stroke();
    } else if (a.kind === 'autumn') {
      /* Autumn clear: a TORNADO that scoops the maple leaves up and carries
         them away. It replaces the rake, which read as a gardener tidying a
         lawn rather than autumn doing anything. The funnel is built from
         tapering rings that widen upward, and the leaves caught in it orbit
         the axis while climbing — the same debris motion the summer tornado
         used to have, now on the season it actually suits. */
      var spinA = timeSeconds * 11;
      var rings = 7;
      for (var m3 = 0; m3 < rings; m3++) {
        /* m3=0 is the ground contact: narrowest. Each ring up is wider. */
        var ryA = -2 - m3 * 4.6;
        var rwA = 2.2 + m3 * 2.5;
        var tiltA = Math.sin(spinA + m3 * 0.85) * (0.8 + m3 * 0.42);
        context.globalAlpha = 0.46 - m3 * 0.045;
        context.strokeStyle = m3 % 2 === 0 ? palette.body : palette.accent;
        context.lineWidth = 1.35;
        context.beginPath();
        context.ellipse(tiltA, ryA, rwA, 2.2 + m3 * 0.28, 0, 0, Math.PI * 2);
        context.stroke();
      }
      /* Leaves caught in the vortex: a few small blades riding the rings. */
      context.globalAlpha = 0.9;
      context.fillStyle = palette.edge;
      for (var lv = 0; lv < 6; lv++) {
        var la = spinA * (0.9 + lv * 0.06) + lv * 1.1;
        var lr = 4 + (lv % 4) * 3.4;
        var lyA = -6 - (lv % 5) * 5.2 - Math.sin(spinA * 0.7 + lv) * 1.5;
        context.beginPath();
        context.ellipse(Math.cos(la) * lr, lyA, 2.6, 1.3, la, 0, Math.PI * 2);
        context.fill();
      }
      /* Dust skirt at the base: the funnel is dragging the ground. */
      context.globalAlpha = 0.3;
      context.fillStyle = palette.accent;
      context.beginPath();
      context.ellipse(0, -1.5, 6.5, 2, 0, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 0.95;
    } else if (a.kind === 'spring') {
      /* Spring clear: SWALLOWS skimming the ground. The previous version was a
         gust of wind with petals spiralling through it — and that was the
         problem: spring's wind and autumn's tornado were both "rotating air",
         so the two seasons cleared the floor the same way and only the colour
         differed. A bird is the one spring image that cannot be confused with
         a vortex: it flies in a straight, low line, wings beating, and the
         petals scatter behind it rather than orbiting anything.

         Two swallows fly as a pair, slightly offset and out of phase, which is
         how swallows actually move and also tells the eye there is more than
         one of them. */
      var beat = timeSeconds * 13;
      var flap = Math.sin(beat);
      context.lineCap = 'round';
      context.lineJoin = 'round';

      var drawSwallow = function (ox, oy, scale, phase) {
        var f = Math.sin(beat + phase);
        context.save();
        context.translate(ox, oy);
        context.scale(scale, scale);
        /* body: a slim dark crescent, nose forward */
        context.fillStyle = palette.edge;
        context.beginPath();
        context.ellipse(0, 0, 5.2, 1.7, -0.12, 0, Math.PI * 2);
        context.fill();
        /* forked tail */
        context.beginPath();
        context.moveTo(-4.4, 0.1);
        context.lineTo(-8.4, -1.9 + f * 0.8);
        context.lineTo(-6.6, 0.5);
        context.lineTo(-8.6, 2.1 + f * 0.8);
        context.closePath();
        context.fill();
        /* wings: a swept boomerang above the body, rising and falling */
        var lift = f * 3.4;
        context.strokeStyle = palette.edge;
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(-1.2, -0.4);
        context.quadraticCurveTo(1.2, -5.2 - lift, 6.0, -6.4 - lift);
        context.stroke();
        context.beginPath();
        context.moveTo(-1.2, 0.4);
        context.quadraticCurveTo(1.2, 4.6 + lift, 6.0, 5.6 + lift);
        context.stroke();
        /* head */
        context.fillStyle = palette.body;
        context.beginPath();
        context.arc(4.6, -0.5, 1.5, 0, Math.PI * 2);
        context.fill();
        context.restore();
      };

      context.globalAlpha = 0.92;
      drawSwallow(-1.5, -13, 1.0, 0);
      context.globalAlpha = 0.7;
      drawSwallow(-9, -4.5, 0.76, 1.5);

      /* --- petals scattered by the wingbeat, trailing behind ------------- */
      for (var pt = 0; pt < 5; pt++) {
        var pt2 = (timeSeconds * 0.8 + pt * 0.2) % 1;
        var px = -6 - pt2 * 20;
        var py = -3 - (pt % 3) * 4.2 - Math.sin(pt2 * 6 + pt) * 1.8;
        context.globalAlpha = 0.75 * (1 - pt2 * 0.7);
        context.fillStyle = pt % 2 === 0 ? palette.body : palette.accent;
        context.save();
        context.translate(px, py);
        context.rotate(pt2 * 5 + pt);
        context.beginPath();
        context.ellipse(0, 0, 2.4, 1.3, 0, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }
      context.globalAlpha = 0.95;
    } else {
      /* Summer clear: a CHILD running after the fireflies, arms up, shooing
         them away. Replaces the old tornado — a funnel of dust in a summer
         meadow never read as "summer", and it made the fireflies look like
         debris being sucked up. A kid chasing them is the actual summer
         memory: nothing is destroyed, they are just startled and drift off.

         Proportions are deliberately CHIBI: a 24px figure with a 9px head is
         a 2.7-head-tall toddler. The first version was 34px tall and only 8.4px
         wide — a 4:1 ratio that rendered as a stick figure, not a cute kid. A
         wide round head plus a stubby body is what reads as "child" at 24px. */
      var run = timeSeconds * 15;
      var stride = Math.sin(run);
      var hop = Math.abs(Math.sin(run)) * 1.6;

      var skin = dark ? '#f7d0ae' : '#f0bd97';
      var cloth = dark ? '#7fd6a8' : '#4fae7a';
      var clothDark = dark ? '#5fbb8c' : '#3d8f61';
      var hairC = dark ? '#4a3528' : '#3a2618';
      var cheek = dark ? 'rgba(255,150,150,0.45)' : 'rgba(240,130,130,0.40)';

      var headR = 7.6;              /* head is the biggest shape on purpose */
      var headY = -headR - 12.5 - hop;
      /* The body stops a little BELOW the head's centre line, and the legs get
         a visible 3px stub below it — otherwise the smock covers the legs and
         the figure looks like a lollipop. */
      var bodyTop = headY + headR * 0.72;
      var bodyBottom = -3.6 - hop;

      /* --- legs: two stubby capsules, feet on the ground line ------------ */
      context.strokeStyle = skin;
      context.lineWidth = 3.2;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(-2.2, bodyBottom);
      context.lineTo(-2.2 + stride * 2.6, -1.2);
      context.stroke();
      context.beginPath();
      context.moveTo(2.2, bodyBottom);
      context.lineTo(2.2 - stride * 2.6, -1.2);
      context.stroke();

      /* --- body: a round little smock, nearly as wide as the head -------- */
      context.fillStyle = cloth;
      context.beginPath();
      context.moveTo(-3.0, bodyTop);
      context.quadraticCurveTo(-6.4, bodyTop + 4, -5.0, bodyBottom + 1.5);
      context.quadraticCurveTo(0, bodyBottom + 3.6, 5.0, bodyBottom + 1.5);
      context.quadraticCurveTo(6.4, bodyTop + 4, 3.0, bodyTop);
      context.closePath();
      context.fill();

      /* --- arms: short and fat, both up in a shoo ------------------------ */
      var wave = Math.sin(timeSeconds * 10);
      context.strokeStyle = skin;
      context.lineWidth = 3.0;
      context.beginPath();
      context.moveTo(4.2, bodyTop + 2.2);
      context.lineTo(8.0 + wave * 1.1, bodyTop - 1.4);
      context.stroke();
      context.beginPath();
      context.moveTo(-4.2, bodyTop + 2.2);
      context.lineTo(-7.6 - wave * 1.1, bodyTop - 2.6);
      context.stroke();

      /* --- head: big, round, slightly egg-shaped ------------------------ */
      context.fillStyle = skin;
      context.beginPath();
      context.ellipse(0.4, headY, headR, headR * 1.02, 0, 0, Math.PI * 2);
      context.fill();
      /* Hair is a CAP, not a helmet: it stops above the brow line so the eyes
         stay visible. The first pass swept it over the top half of the face and
         swallowed the eyes entirely, which is what made the figure read as a
         brown blob with a green rectangle under it. */
      context.fillStyle = hairC;
      context.beginPath();
      context.arc(0.4, headY - 1.6, headR * 0.99, Math.PI * 1.03, Math.PI * 2.02);
      context.fill();
      /* a fringe: two small scallops hanging below the cap on the left */
      context.beginPath();
      context.ellipse(-3.0, headY - 3.4, 3.0, 2.0, 0.2, 0, Math.PI * 2);
      context.fill();
      /* the bounce tuft, kept off the face */
      context.beginPath();
      context.ellipse(-2.2, headY - headR * 0.86 - hop * 0.25, 2.3, 1.5, -0.5, 0, Math.PI * 2);
      context.fill();

      /* Face sits LOW on the head — big forehead, small chin is the chibi cue. */
      context.fillStyle = dark ? '#2b1d14' : '#241610';
      context.beginPath();
      context.arc(-2.3, headY + 1.9, 1.05, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(2.9, headY + 1.9, 1.05, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = dark ? '#2b1d14' : '#241610';
      context.lineWidth = 0.85;
      context.beginPath();
      context.arc(0.4, headY + 2.6, 1.7, 0.3, Math.PI - 0.3);
      context.stroke();
      /* cheeks */
      context.fillStyle = cheek;
      context.beginPath();
      context.ellipse(-4.2, headY + 3.2, 1.6, 1.1, 0, 0, Math.PI * 2);
      context.ellipse(4.8, headY + 3.2, 1.6, 1.1, 0, 0, Math.PI * 2);
      context.fill();

      /* --- the shooshing hand's motion lines ---------------------------- */
      context.strokeStyle = clothDark;
      context.globalAlpha = 0.5;
      context.lineWidth = 1.0;
      for (var w2 = 0; w2 < 3; w2++) {
        var ay = bodyTop - 3 - w2 * 2.2;
        context.beginPath();
        context.arc(8.6 + wave * 1.3, ay, 3.2 + w2 * 1.0, -0.9, 0.9);
        context.stroke();
      }
      context.globalAlpha = 0.95;
    }
    context.restore();
  };
  var resolveSeason = function () {
    return config.season === "auto" ? seasonForDate(new Date()) : config.season;
  };

  var resize = function () {
    var rect = canvas.getBoundingClientRect();
    /* A canvas measured before layout resolves reports 0 (or 1) and every
       particle would then be born into a one-pixel column at the left edge —
       the "spraying from the top-left" symptom. Fall back to the viewport. */
    var rectW = rect.width > 8 ? rect.width : window.innerWidth;
    var rectH2 = rect.height > 8 ? rect.height : window.innerHeight;
    var nextWidth = Math.max(8, Math.round(rect.width > 8 ? rect.width : window.innerWidth));
    var nextHeight = Math.max(8, Math.round(rectH2));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (nextWidth === width && nextHeight === height && canvas.width === Math.round(nextWidth * dpr)) return;
    var firstRealMeasure = !measured;
    measured = true;
    width = nextWidth;
    height = nextHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    var list = pool.list;
    for (var i = 0; i < list.length; i++) {
      list[i].x = Math.random() * width;
      if (firstRealMeasure) list[i].y = -Math.random() * height * 0.55;
    }
    lastCounts = { far: 0, mid: 0 };
    syncPile();
  };

  /* The cap is the season's own: switching 春 → 冬 may legitimately allow more
     particles, so it is re-read on every recompute rather than captured once. */
  var capFor = function () { return Math.round(seasonValue(config, season, 'MaxParticles', 180)); };

  var applyCounts = function (multiplier) {
    var cap = capFor();
    var base = cap;
    var targets = { far: 0, mid: 0 };
    /* A cap of 0 IS the off switch: the settings page has no master toggle any
       more, so "zero particles allowed" has to mean "draw nothing" rather than
       "draw the degraded fallback", which would keep a few alive. */
    if (cap <= 0 || reduced) { targets.far = 0; targets.mid = 0; }
    else if (level >= 2) { targets = splitCounts(Math.round(base * 0.3), config, season); }
    else if (level >= 1) { targets = splitCounts(Math.round(base * 0.6), config, season); }
    else { targets = splitCounts(Math.round(Math.min(base * multiplier * effectiveDensity(season, config), cap)), config, season); }
    if (targets.far + targets.mid > cap) { targets = splitCounts(cap, config, season); }
    lastCounts = targets;
    /* Newly spawned particles must use the same per-season opacity and size as
       recycled ones. Passing a global scale here made a season's own slider
       apply only after a particle had wrapped once. */
    pool.ensure(targets, season, width, height, dark,
      effectiveOpacity(season, config), effectiveSize(season, config));
  };

  var step = function (deltaSeconds, timeSeconds) {
    pool.age(deltaSeconds);
    stepActor(deltaSeconds, timeSeconds);
    /* sweepPile reads the previous frame's x to derive the stroke direction,
       so it must run before lastX is advanced. */
    sweepPile();
    pointer.lastX = pointer.x;
    for (var fi = pool.restingFireflies.length - 1; fi >= 0; fi--) {
      var ff = pool.restingFireflies[fi];
      if (!ff.swept) continue;
      if (ff.swept) {
        ff.x += ff.scatterVX * deltaSeconds;
        ff.y += ff.scatterVY * deltaSeconds;
        ff.scatterVY += 55 * deltaSeconds;
        if (ff.y > height + 20 || ff.x < -20 || ff.x > width + 20) pool.restingFireflies.splice(fi, 1);
      }
    }
    var list = pool.list;
    var fall = effectiveSpeed(season, config) * 46;
    var sway = effectiveSway(season, config) / 100;
    var accumulate = effectiveFlag(season, config, "Accumulation");
    var partSize = effectiveSize(season, config);
    var partOpacity = effectiveOpacity(season, config);
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      var layerSpeed = LAYER_SPEED[p.layer];
      p.phase += deltaSeconds * 0.9;
      p.angle += p.spin * deltaSeconds * layerSpeed;
      var fallRate = fall * layerSpeed * p.speed;
      if (p.warm > 0) { p.warm = Math.max(0, p.warm - deltaSeconds * 0.8); if (p.y < 0) fallRate *= 1 + p.warm * 2.5; }
      var swayX = Math.sin(p.phase) * 18 * sway * p.drift * layerSpeed;
      var wind = windField.sample(p.x, p.y, timeSeconds + p.wobble * 10);
      swayX += wind.x * 26 * sway * layerSpeed;
      fallRate += wind.y * 8 * layerSpeed;
      p.x += swayX * deltaSeconds;
      p.y += fallRate * deltaSeconds * (p.layer === 'mid' ? 1 : 0.6);
      if (season === 'summer' && accumulate && p.y > height - 8) {
        pool.restFirefly(p.x, height);
        resetParticle(p, width, height, season, p.layer, false, dark, partOpacity, partSize);
        continue;
      }
      if (accumulate && pileHeights.length > 0 && p.y > height - pileHeightAt(p.x) - 2) {
        deposit(p.x, p.size * 0.5, p.shape, p.alpha);
        resetParticle(p, width, height, season, p.layer, false, dark, partOpacity, partSize);
        continue;
      }
      if (p.y > height + 14) resetParticle(p, width, height, season, p.layer, false, dark, partOpacity, partSize);
      if (p.x < -30) p.x = width + 20;
      if (p.x > width + 30) p.x = -20;
    }
    checkClearTrigger();
  };

  var draw = function (timeSeconds, multiplier) {
    context.clearRect(0, 0, width, height);
    /* "conversation" confines every drawn layer to the reading column. The
       clip is applied to the context rather than to particle coordinates so
       the pile, the actor and the splash motes are constrained too, and it is
       restored before the safe-area / occlusion passes which erase across the
       whole canvas on purpose. */
    var clipped = config.scope === 'conversation' && clipRect !== null;
    if (clipped) {
      context.save();
      context.beginPath();
      context.rect(clipRect.left, clipRect.top, clipRect.width, clipRect.height);
      context.clip();
    }
    var list = pool.list;
    var calls = 0;
    var budget = Math.round(seasonValue(config, season, 'DrawBudget', 240));
    var breeze = Math.sin(timeSeconds * 0.35) * 0.5 + 0.5;
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (calls >= budget) break;
      var sprite = spriteFor(season, p.layer, p.shape, dark);
      var drawSize = p.size * 3.4;
      var alpha = p.alpha;
      if (season === 'summer') {
        var t2 = timeSeconds * 0.55 + p.phase * 3.7;
        var breathe = 0.5 + 0.5 * Math.sin(t2);
        var flutter = 0.5 + 0.5 * Math.sin(t2 * 2.31 + p.wobble * 11);
        var pulse = breathe * 0.72 + flutter * 0.28;
        if (pulse < 0.35) pulse = pulse * 0.25;
        alpha *= 0.18 + pulse * 0.9;
      }
      if (season === 'spring') alpha *= 0.85 + breeze * 0.15;
      context.globalAlpha = clamp(alpha, 0, 1);
      if (p.layer === 'mid' && (season === 'autumn' || season === 'spring')) {
        context.save();
        context.translate(p.x, p.y);
        var flip = Math.cos(p.angle) < 0 ? -1 : 1;
        context.scale(flip, 1);
        context.rotate(p.angle * 0.2);
        context.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
        context.restore();
      } else {
        context.drawImage(sprite, p.x - drawSize / 2, p.y - drawSize / 2, drawSize, drawSize);
      }
      calls++;
    }
    var rfPalette = PALETTES[season][dark ? 'dark' : 'light'];
    for (var rf = 0; effectiveFlag(season, config, "Accumulation") && rf < pool.restingFireflies.length; rf++) {
      var ff2 = pool.restingFireflies[rf];
      var glow = 0.35 + 0.55 * Math.abs(Math.sin(timeSeconds * ff2.rate + ff2.phase));
      context.globalAlpha = clamp(glow * 0.8, 0, 1);
      context.fillStyle = rfPalette.body;
      context.beginPath();
      context.arc(ff2.x, ff2.y, 2.2, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = clamp(glow * 0.3, 0, 1);
      context.fillStyle = rfPalette.accent;
      context.beginPath();
      context.arc(ff2.x, ff2.y, 4.5, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    drawPile(timeSeconds);
    drawActor(timeSeconds);
    if (clipped) context.restore();
    if (config.scope === 'safe') paintSafeArea(context, width, height, config.safeStrength / 100 * 1.15);
    if (config.overlayPolicy === 'avoid') paintOcclusion(context, probe.sample(false), 8);
  };

  var multiplier = 1;

  var tick = function (now) {
    if (!running) return;
    /* No master switch: the season's particle cap reaching 0 is what turns the
       effect off, and applyCounts already yields an empty pool for that. */
    frame = requestAnimationFrame(tick);
    var delta = lastTime === 0 ? 16 : now - lastTime;
    lastTime = now;
    if (delta > 120) delta = 120;
    var fps = 1000 / Math.max(delta, 1);
    var threshold = seasonValue(config, season, 'DegradeFps', 45);
    if (fps < threshold) {
      if (slowSince === 0) slowSince = now;
      else if (now - slowSince > 1500) { level = Math.min(2, level + 1); slowSince = 0; }
    } else {
      slowSince = 0;
      if (level > 0 && fps > threshold + 12) level -= 1;
    }
    season = resolveSeason();
    syncPile();
    if (now - textTimer > 400) {
      textTimer = now;
      if (!textTarget || !textTarget.isConnected) textTarget = options.getTextTarget ? options.getTextTarget() : null;
      updateTextBand(textTarget);
      clipRect = config.scope === 'conversation' ? conversationClip(textTarget, width, height) : null;
      if (config.overlayPolicy === 'avoid') probe.sample(true);
    }
    applyCounts(multiplier);
    if (!reduced && capFor() > 0) {
      step(Math.min(delta, 50) / 1000, now / 1000);
      draw(now / 1000, multiplier);
    } else {
      context.clearRect(0, 0, width, height);
    }
    if (onFrame) onFrame({ fps: fps, level: level, counts: lastCounts, season: season, multiplier: multiplier });
  };

  return {
    canvas: canvas,
    start: function () {
      if (running) return;
      running = true;
      resize();
      lastTime = 0;
      frame = requestAnimationFrame(tick);
    },
    stop: function () {
      running = false;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    },
    resize: resize,
    setConfig: function (next) {
      var previousSeason = season;
      var previousScope = config.scope;
      config = normalizeConfig(next);
      season = resolveSeason();
      if (config.scope !== previousScope) {
        /* Re-measure now rather than up to 400ms later: switching the scope is
           a user action and the very next frame should already obey it. */
        if (!textTarget || !textTarget.isConnected) textTarget = options.getTextTarget ? options.getTextTarget() : null;
        clipRect = config.scope === 'conversation' ? conversationClip(textTarget, width, height) : null;
      }
      if (season !== previousSeason) {
        /* Repaint in-flight particles with the new season's shape, opacity and
           size so a switch is immediate rather than waiting for wrap-around. */
        pool.reseason(season, dark, effectiveOpacity(season, config), effectiveSize(season, config));
        pileHeights.fill(0);
        pileRest.length = 0;
        pool.clearRestingFireflies();
        actor = null;
        clearArmed = true;
      }
      applyCounts(multiplier);
    },
    setDark: function (value) { dark = !!value; },
    setReduced: function (value) { reduced = !!value; applyCounts(multiplier); },
    setMultiplier: function (value) { multiplier = clamp(value, 0, 2.2); },
    setPointer: function (x, y, active) { pointer.x = x; pointer.y = y; pointer.active = !!active; },
    /* Manual clear: bring the season's clearing actor out right now. No-op
       while one is already crossing — two actors at once would look like a
       glitch, and the second clear has nothing left to clear anyway. */
    clearNow: function () {
      if (actor !== null || capFor() <= 0) return false;
      clearArmed = false;
      spawnActor();
      return true;
    },
    splash: function (left, right, topY) {
      if (capFor() <= 0) return;
      var amount = splashAmount(season, config);
      if (amount <= 0) return;
      pool.splash(left, right, topY, season, 'mid', amount, dark,
        effectiveOpacity(season, config), effectiveSize(season, config));
    },
    stats: function () {
      var pt = 0;
      for (var s3 = 0; s3 < pileHeights.length; s3++) pt += pileHeights[s3];
      return { count: pool.size(), counts: lastCounts, level: level, reduced: reduced,
        season: season, multiplier: multiplier,
        pileTotal: Math.round(pt), pileRest: pileRest.length,
        fireflies: pool.restingFireflies.length,
        actor: actor === null ? null : actor.kind };
    }
  };
}

function createOverlayProbe(options) {
  var threshold = 1000;
  var ratio = 0.15;
  var lastSample = 0;
  var rects = [];
  var sample = function (force) {
    var nowB = Date.now();
    if (!force && nowB - lastSample < 200) return rects;
    lastSample = nowB;
    var found = [];
    var nodes = document.body.children;
    var viewportArea = window.innerWidth * window.innerHeight;
    for (var iB = 0; iB < nodes.length; iB++) {
      var node = nodes[iB];
      if (node === options.canvas) continue;
      if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE' || node.tagName === 'LINK') continue;
      var style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      if (style.position !== 'fixed') continue;
      var z = parseInt(style.zIndex, 10);
      if (!isFinite(z) || z < threshold) continue;
      var rect = node.getBoundingClientRect();
      if (rect.width * rect.height < viewportArea * ratio) continue;
      found.push({ x: rect.left, y: rect.top, width: rect.width, height: rect.height });
    }
    rects = found;
    return rects;
  };
  return { sample: sample, rects: function () { return rects; } };
}

var SEASONS_EXPORT = {
  normalizeConfig,
  seasonForDate,
  resolveSkinSeason,
  skinStrengthFor,
  SWITCH_SPECS,
  switchIsOn,
  switchValue,
  effectiveFlag,
  splashAmount,
  SPLASH_MAX: SPLASH_MAX,
  SEASON_IDS: SEASON_IDS,
  PER_SEASON_DEFAULTS: PER_SEASON_DEFAULTS,
  createFlowSampler,
  createRenderer,
  createOverlayProbe,
  splitCounts,
  DEFAULTS,
  updateTextBand,
  paintSafeArea,
  paintOcclusion
};

var engine = SEASONS_EXPORT;

/* dsh-theme-four-seasons — canvas skin art (browser only).
   ---------------------------------------------------------------------------
   Four seasons x light/dark, each one is a whole-page background. This module
   draws the decoration layer as a self-contained SVG string; nothing here touches
   a --dsw-* token, so it cannot fight any other theme/skin plugin.

   Two coordinate rules that cost real debugging time, keep them:
     · gradientUnits="userSpaceOnUse" needs a UNIT on r. A bare r="820" is parsed
       as 820% and paints one giant gradient over the whole canvas.
     · the sky gradient must finish by 44% height. A longer ramp washes a dark
       theme out to grey.

   The layout rule is the point of the design: ornaments only live on the top
   sky band, the left/right edges and the bottom edge. The reading column in the
   middle stays empty, which is why the skin never needs a scrim behind text. */

var CANVAS_W = 1600;
var CANVAS_H = 1000;

var SCENES = {
  spring: {
    key: "spring",
    name: "春",
    title: "樱 · 花信",
    light: {
      /* Sky is tinted on the palette's hue (okH 333), not a warmer sRGB pink:
         at H≈24 the canvas read 51° off the page tint and the two seasons'
         pinks disagreed at the seam where the canvas meets the page. */
      sky: "#faf3f9", skyTop: "#f3ddee",
      bloom: "rgba(255,208,214,0.30)",
      blossom: "rgba(236,150,170,0.78)", blossomCore: "rgba(255,255,255,0.95)",
      branch: "rgba(120,98,96,0.26)", petal: "rgba(255,176,190,0.55)",
      grain: 0.020, vignette: "rgba(196,140,150,0.10)"
    },
    dark: {
      sky: "#1a1418", skyTop: "#3a2530",
      bloom: "rgba(255,150,178,0.14)",
      blossom: "rgba(255,214,226,0.62)", blossomCore: "rgba(255,150,178,0.75)",
      branch: "rgba(230,196,200,0.14)", petal: "rgba(255,170,190,0.30)",
      grain: 0.030, vignette: "rgba(0,0,0,0.34)"
    }
  },
  summer: {
    key: "summer",
    name: "夏",
    title: "萤 · 长昼",
    light: {
      sky: "#f2f8f1", skyTop: "#c8e6c5",
      bloom: "rgba(168,226,158,0.34)",
      blossom: "rgba(96,166,110,0.74)", blossomCore: "rgba(206,244,190,0.85)",
      branch: "rgba(74,120,78,0.26)", petal: "rgba(150,222,150,0.45)",
      grain: 0.020, vignette: "rgba(110,160,110,0.12)"
    },
    dark: {
      sky: "#0f1b15", skyTop: "#163a26",
      bloom: "rgba(120,230,150,0.13)",
      blossom: "rgba(178,238,184,0.46)", blossomCore: "rgba(150,240,160,0.70)",
      branch: "rgba(182,226,190,0.13)", petal: "rgba(140,232,150,0.28)",
      grain: 0.032, vignette: "rgba(0,0,0,0.38)"
    }
  },
  autumn: {
    key: "autumn",
    name: "秋",
    title: "枫 · 落霜",
    light: {
      sky: "#fdf5ec", skyTop: "#fcdfc3",
      bloom: "rgba(255,206,150,0.34)",
      blossom: "rgba(226,138,74,0.80)", blossomCore: "rgba(255,206,150,0.80)",
      branch: "rgba(132,92,66,0.28)", petal: "rgba(240,160,96,0.52)",
      grain: 0.021, vignette: "rgba(180,130,96,0.12)"
    },
    dark: {
      /* H≈51 read 21° off the autumn palette's okH 72 — brown, not amber. */
      sky: "#1a150f", skyTop: "#372713",
      bloom: "rgba(255,176,110,0.13)",
      blossom: "rgba(252,190,132,0.52)", blossomCore: "rgba(255,196,136,0.68)",
      branch: "rgba(232,204,176,0.13)", petal: "rgba(255,178,110,0.28)",
      grain: 0.030, vignette: "rgba(0,0,0,0.36)"
    }
  },
  winter: {
    key: "winter",
    name: "冬",
    title: "雪 · 夜灯",
    light: {
      sky: "#f4f8fb", skyTop: "#d9e8f3",
      bloom: "rgba(208,229,243,0.36)",
      blossom: "rgba(255,255,255,0.95)", blossomCore: "rgba(214,234,246,0.90)",
      branch: "rgba(92,116,138,0.24)", petal: "rgba(206,228,242,0.60)",
      /* Pre-blended solids: a snow ridge on a near-white page still needs to read
         as snow, which a low-alpha white can never do. */
      ridgeFar: "#e6eff7", ridgeNear: "#cfdeec",
      grain: 0.018, vignette: "rgba(120,150,176,0.10)"
    },
    dark: {
      /* H≈261 was violet-leaning; the winter palette sits at okH 239. */
      sky: "#08161f", skyTop: "#1c2c3c",
      bloom: "rgba(160,208,240,0.12)",
      blossom: "rgba(232,244,255,0.55)", blossomCore: "rgba(180,222,246,0.55)",
      branch: "rgba(206,224,240,0.13)", petal: "rgba(196,224,244,0.30)",
      ridgeFar: "#1b2c40", ridgeNear: "#162538",
      grain: 0.030, vignette: "rgba(0,0,0,0.40)"
    }
  }
};

var SKIN_SEASONS = ["spring", "summer", "autumn", "winter"];

/* ---------- helpers ---------- */

/* Deterministic pseudo random: the same skin renders byte-identical every time,
   so the generated data URI can be cached and compared across reloads. */
function skinRng(seed) {
  var s = 0;
  for (var i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) % 2147483647;
  if (s <= 0) s += 2147483646;
  return function () {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function p2(v) {
  return Math.round(v * 100) / 100;
}

function twig(x1, y1, x2, y2, x3, y3, width) {
  return '<path d="M' + p2(x1) + ' ' + p2(y1) + ' Q' + p2(x2) + ' ' + p2(y2) + ' ' + p2(x3) + ' ' + p2(y3) +
    '" stroke-width="' + p2(width) + '"/>';
}

function blossom(cx, cy, rad, fill, core) {
  var out = ['<g transform="translate(' + p2(cx) + ' ' + p2(cy) + ')">'];
  for (var i = 0; i < 5; i++) {
    out.push('<ellipse cx="0" cy="' + p2(-rad * 0.62) + '" rx="' + p2(rad * 0.5) + '" ry="' + p2(rad * 0.78) +
      '" transform="rotate(' + p2(72 * i + 8) + ')" fill="' + fill + '"/>');
  }
  if (core) out.push('<circle r="' + p2(rad * 0.28) + '" fill="' + core + '"/>');
  out.push("</g>");
  return out.join("");
}

function petalShape(cx, cy, len, ang, fill, alpha) {
  return '<g transform="translate(' + p2(cx) + ' ' + p2(cy) + ') rotate(' + p2(ang) + ')">' +
    '<path d="M0 0 C' + p2(-len * 0.34) + ' ' + p2(-len * 0.36) + ' ' + p2(-len * 0.2) + ' ' + p2(-len * 0.92) +
    ' 0 ' + p2(-len) + ' C' + p2(len * 0.2) + ' ' + p2(-len * 0.92) + ' ' + p2(len * 0.34) + ' ' + p2(-len * 0.36) +
    ' 0 0 Z" fill="' + fill + '" opacity="' + alpha + '"/>' +
    '<path d="M0 ' + p2(-len * 0.1) + ' L0 ' + p2(-len * 0.86) + '" stroke="' + fill + '" stroke-width="' + p2(len * 0.05) +
    '" opacity="' + p2(alpha * 0.5) + '"/>' +
  '</g>';
}

/* Broadleaf with a midrib and two pairs of veins. Without the veins a leaf
   collapses into a featureless lens shape at thumbnail size. */
function leafShape(cx, cy, len, ang, fill, alpha) {
  return '<g transform="translate(' + p2(cx) + ' ' + p2(cy) + ') rotate(' + p2(ang) + ')">' +
    '<path d="M0 0 C' + p2(len * 0.62) + ' ' + p2(-len * 0.26) + ' ' + p2(len * 0.46) + ' ' + p2(-len * 0.74) +
    ' 0 ' + p2(-len) + ' C' + p2(-len * 0.46) + ' ' + p2(-len * 0.74) + ' ' + p2(-len * 0.62) + ' ' + p2(-len * 0.26) +
    ' 0 0 Z" fill="' + fill + '" opacity="' + alpha + '"/>' +
    '<path d="M0 ' + p2(-len * 0.06) + ' L0 ' + p2(-len * 0.88) + '" stroke="' + fill + '" stroke-width="' + p2(len * 0.055) +
    '" opacity="' + p2(Math.min(1, alpha * 0.9)) + '"/>' +
    '<path d="M0 ' + p2(-len * 0.34) + ' L' + p2(len * 0.22) + ' ' + p2(-len * 0.52) +
    ' M0 ' + p2(-len * 0.34) + ' L' + p2(-len * 0.22) + ' ' + p2(-len * 0.52) +
    ' M0 ' + p2(-len * 0.58) + ' L' + p2(len * 0.16) + ' ' + p2(-len * 0.72) +
    ' M0 ' + p2(-len * 0.58) + ' L' + p2(-len * 0.16) + ' ' + p2(-len * 0.72) +
    '" stroke="' + fill + '" stroke-width="' + p2(len * 0.04) + '" opacity="' + p2(Math.min(1, alpha * 0.7)) + '"/>' +
  '</g>';
}

/* Maple: wide rounded lobes. Pointed lobes read as a star, not a leaf. */
function mapleShape(cx, cy, len, ang, fill, alpha) {
  var l = len;
  return '<g transform="translate(' + p2(cx) + ' ' + p2(cy) + ') rotate(' + p2(ang) + ')">' +
    '<path d="M0 0' +
      ' C' + p2(-l * 0.10) + ' ' + p2(-l * 0.22) + ' ' + p2(-l * 0.20) + ' ' + p2(-l * 0.26) + ' ' + p2(-l * 0.30) + ' ' + p2(-l * 0.28) +
      ' C' + p2(-l * 0.52) + ' ' + p2(-l * 0.24) + ' ' + p2(-l * 0.68) + ' ' + p2(-l * 0.30) + ' ' + p2(-l * 0.74) + ' ' + p2(-l * 0.40) +
      ' C' + p2(-l * 0.52) + ' ' + p2(-l * 0.44) + ' ' + p2(-l * 0.42) + ' ' + p2(-l * 0.50) + ' ' + p2(-l * 0.38) + ' ' + p2(-l * 0.54) +
      ' C' + p2(-l * 0.62) + ' ' + p2(-l * 0.62) + ' ' + p2(-l * 0.66) + ' ' + p2(-l * 0.72) + ' ' + p2(-l * 0.60) + ' ' + p2(-l * 0.86) +
      ' C' + p2(-l * 0.42) + ' ' + p2(-l * 0.78) + ' ' + p2(-l * 0.22) + ' ' + p2(-l * 0.74) + ' ' + p2(-l * 0.14) + ' ' + p2(-l * 0.80) +
      ' C' + p2(-l * 0.12) + ' ' + p2(-l * 0.92) + ' ' + p2(-l * 0.06) + ' ' + p2(-l * 1.00) + ' 0 ' + p2(-l * 1.00) +
      ' C' + p2(l * 0.06) + ' ' + p2(-l * 1.00) + ' ' + p2(l * 0.12) + ' ' + p2(-l * 0.92) + ' ' + p2(l * 0.14) + ' ' + p2(-l * 0.80) +
      ' C' + p2(l * 0.22) + ' ' + p2(-l * 0.74) + ' ' + p2(l * 0.42) + ' ' + p2(-l * 0.78) + ' ' + p2(l * 0.60) + ' ' + p2(-l * 0.86) +
      ' C' + p2(l * 0.66) + ' ' + p2(-l * 0.72) + ' ' + p2(l * 0.62) + ' ' + p2(-l * 0.62) + ' ' + p2(l * 0.38) + ' ' + p2(-l * 0.54) +
      ' C' + p2(l * 0.42) + ' ' + p2(-l * 0.50) + ' ' + p2(l * 0.52) + ' ' + p2(-l * 0.44) + ' ' + p2(l * 0.74) + ' ' + p2(-l * 0.40) +
      ' C' + p2(l * 0.68) + ' ' + p2(-l * 0.30) + ' ' + p2(l * 0.52) + ' ' + p2(-l * 0.24) + ' ' + p2(l * 0.30) + ' ' + p2(-l * 0.28) +
      ' C' + p2(l * 0.20) + ' ' + p2(-l * 0.26) + ' ' + p2(l * 0.10) + ' ' + p2(-l * 0.22) + ' 0 0' +
    ' Z" fill="' + fill + '" opacity="' + alpha + '"/>' +
    '<path d="M0 ' + p2(-l * 0.06) + ' L0 ' + p2(-l * 0.66) + '" stroke="' + fill + '" stroke-width="' + p2(l * 0.055) +
    '" opacity="' + p2(Math.min(1, alpha * 0.85)) + '"/>' +
  '</g>';
}

function grain(seed, alpha) {
  var r = skinRng(seed + "/grain");
  var out = [];
  for (var i = 0; i < 460; i++) {
    out.push('<circle cx="' + p2(r() * CANVAS_W) + '" cy="' + p2(r() * CANVAS_H) + '" r="' + p2(0.5 + r() * 1.1) +
      '" opacity="' + p2(0.14 + r() * 0.42) + '"/>');
  }
  return '<g fill="#ffffff" opacity="' + alpha + '">' + out.join("") + '</g>';
}

/* Six-armed snowflake: three long spokes plus a short barb on each, rotated 30°.
   Drawn with strokes so it stays crisp at any scale, and kept hollow (no fill)
   so it reads as crystal rather than a blob. */
function snowflake(cx, cy, radius, color, alpha, angle) {
  var arm = radius;
  var out = ['<g transform="translate(' + p2(cx) + ' ' + p2(cy) + ') rotate(' + p2(angle) + ')" stroke="' + color +
    '" stroke-width="' + p2(Math.max(0.8, radius * 0.16)) + '" stroke-linecap="round" fill="none" opacity="' + alpha + '">'];
  for (var i = 0; i < 3; i++) {
    var a = i * 60;
    out.push('<line x1="' + p2(-arm) + '" y1="0" x2="' + p2(arm) + '" y2="0" transform="rotate(' + a + ')"/>');
  }
  for (var b = 0; b < 6; b++) {
    var ang = (b * 60) * Math.PI / 180;
    var bx = Math.cos(ang) * arm * 0.55;
    var by = Math.sin(ang) * arm * 0.55;
    var deg = b * 60;
    out.push('<line x1="' + p2(bx) + '" y1="' + p2(by) + '" x2="' + p2(bx * 0.72 + 4) + '" y2="' + p2(by * 0.72) +
      '" transform="rotate(' + (deg - 40) + ' ' + p2(bx) + ' ' + p2(by) + ')"/>');
    out.push('<line x1="' + p2(bx) + '" y1="' + p2(by) + '" x2="' + p2(bx * 0.72 + 4) + '" y2="' + p2(by * 0.72) +
      '" transform="rotate(' + (deg + 40) + ' ' + p2(bx) + ' ' + p2(by) + ')"/>');
  }
  out.push("</g>");
  return out.join("");
}

/* ---------- per-season ornaments ---------- */

function springBranch(s) {
  var r = skinRng("spring/branch");
  var g = ['<g stroke="' + s.branch + '" fill="none" stroke-linecap="round">'];
  g.push(twig(-40, 120, 180, 40, 420, 118, 7.5));
  g.push(twig(120, 78, 260, 108, 380, 96, 4.2));
  g.push(twig(210, 62, 330, 30, 470, -10, 3.4));
  g.push(twig(90, 96, 120, 180, 60, 232, 3.0));
  g.push(twig(300, 88, 372, 146, 430, 150, 2.4));
  g.push(twig(360, 104, 402, 60, 430, 42, 1.8));
  g.push("</g>");

  var spots = [
    [180, 46, 22], [246, 96, 18], [300, 112, 24], [330, 36, 16], [372, 94, 19],
    [404, 62, 14], [424, 116, 21], [430, 152, 15], [120, 168, 16], [60, 214, 19],
    [448, 34, 12], [268, 106, 14], [344, 122, 13], [96, 122, 12], [212, 76, 15], [390, 132, 11]
  ];
  var flora = ['<g>'];
  for (var i = 0; i < spots.length; i++) {
    var p = spots[i];
    var jx = p[0] + (r() - 0.5) * 14;
    var jy = p[1] + (r() - 0.5) * 14;
    flora.push('<circle cx="' + p2(jx) + '" cy="' + p2(jy) + '" r="' + p2(p[2] * 1.9) + '" fill="' + s.blossomCore + '" opacity="0.16"/>');
    flora.push(blossom(jx, jy, p[2] * (0.85 + r() * 0.3), s.blossom, s.blossomCore));
  }
  flora.push("</g>");

  var drifts = [
    [560, 90, 30, 24], [700, 150, 24, -32], [840, 60, 22, 48], [980, 190, 27, 12],
    [1120, 100, 23, -18], [1260, 240, 28, 36], [1380, 70, 20, -46], [1480, 300, 26, 62],
    [620, 290, 19, 70], [760, 360, 20, -8], [900, 300, 17, 40], [1050, 380, 21, -26],
    [1200, 340, 16, 54], [1320, 430, 19, 18], [1460, 180, 17, -62], [520, 200, 15, 30]
  ];
  var accent = ['<g>'];
  for (var j = 0; j < drifts.length; j++) {
    var d = drifts[j];
    accent.push(petalShape(d[0], d[1], d[2], d[3], s.petal, p2(0.55 + r() * 0.35)));
  }
  accent.push("</g>");
  return { flora: g.join("") + flora.join(""), accent: accent.join("") };
}

function summerLeaves(s) {
  var r = skinRng("summer/leaves");
  var g = ['<g stroke="' + s.branch + '" fill="none" stroke-linecap="round">'];
  g.push(twig(1660, -30, 1420, 90, 1240, 200, 6.5));
  g.push(twig(1400, 70, 1330, 170, 1260, 214, 3.6));
  g.push(twig(1470, 40, 1520, 150, 1560, 200, 3.0));
  g.push(twig(1300, 130, 1240, 240, 1180, 300, 2.4));
  g.push(twig(-30, 1060, 90, 930, 220, 880, 6.0));
  g.push(twig(60, 960, 130, 1000, 210, 986, 3.0));
  g.push(twig(140, 906, 190, 830, 240, 806, 2.4));
  g.push("</g>");

  var canopy = [
    [1500, 60, 88, 190], [1420, 130, 76, 210], [1560, 150, 70, 160], [1360, 60, 66, 230],
    [1470, 210, 74, 175], [1300, 190, 62, 200], [1230, 260, 56, 160], [1580, 250, 60, 205],
    [1180, 320, 48, 185], [1520, 340, 54, 150], [1420, 380, 42, 215], [1090, 200, 40, 140],
    [120, 940, 82, 30], [200, 900, 68, 55], [60, 1000, 76, 10], [260, 980, 56, 40],
    [40, 880, 60, 70], [300, 920, 44, 20], [170, 1000, 48, 65]
  ];
  var flora = ['<g>'];
  for (var i = 0; i < canopy.length; i++) {
    var c = canopy[i];
    flora.push(leafShape(c[0], c[1], c[2] * (0.9 + r() * 0.25), c[3], s.blossom, p2(0.34 + r() * 0.30)));
  }
  flora.push("</g>");

  /* Firefly glow. These used to be 18 discs up to r=36 with a 1.9x halo on top,
     scattered over the whole canvas — at that size they read as pale blotches
     that made the page look dirty rather than alive. Fireflies are SMALL and
     FEW: eight lights, capped at r=13, and the halo pulled back to 1.55x so a
     light looks like a point that glows, not a stain. The three biggest sit
     where the eye lands first; the rest are scattered hints. */
  var spots = [
    [1352, 262, 13], [1462, 372, 10], [1268, 178, 11],
    [330, 268, 9], [612, 316, 8], [900, 168, 10],
    [240, 402, 7], [1052, 246, 8]
  ];
  var accent = ['<g>'];
  for (var j = 0; j < spots.length; j++) {
    var p = spots[j];
    var a = p2(0.26 + r() * 0.22);
    accent.push('<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p2(p[2] * 1.55) + '" fill="' + s.blossomCore + '" opacity="' + p2(a * 0.20) + '"/>');
    accent.push('<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '" fill="' + s.blossomCore + '" opacity="' + a + '"/>');
  }
  accent.push("</g>");
  return { flora: g.join("") + flora.join(""), accent: accent.join("") };
}

function autumnMaple(s) {
  var r = skinRng("autumn/maple");
  var g = ['<g stroke="' + s.branch + '" fill="none" stroke-linecap="round">'];
  g.push(twig(1640, 1010, 1380, 900, 1160, 866, 7.0));
  g.push(twig(1480, 940, 1440, 830, 1400, 782, 3.6));
  g.push(twig(1300, 884, 1250, 780, 1200, 742, 3.0));
  g.push(twig(1560, 962, 1560, 860, 1548, 806, 2.4));
  g.push(twig(1200, 858, 1130, 800, 1090, 770, 2.2));
  g.push("</g>");

  var spots = [
    [1150, 856, 86, 200], [1210, 800, 74, 150], [1270, 752, 82, 220], [1320, 838, 64, 175],
    [1382, 782, 76, 205], [1412, 876, 60, 160], [1452, 822, 68, 190], [1512, 906, 72, 145],
    [1548, 846, 54, 210], [1300, 898, 52, 130], [1186, 792, 54, 240], [1450, 934, 46, 165],
    [1102, 892, 62, 185], [1340, 866, 42, 250]
  ];
  var flora = ['<g>'];
  for (var i = 0; i < spots.length; i++) {
    var p = spots[i];
    flora.push(mapleShape(p[0], p[1], p[2], p[3] + (r() - 0.5) * 40, s.blossom, p2(0.34 + r() * 0.3)));
  }
  flora.push("</g>");

  var drifts = [
    [520, 150, 40, 40], [700, 280, 46, -25], [860, 130, 34, 65], [1010, 320, 42, 10],
    [1140, 180, 36, -50], [1260, 400, 44, 30], [380, 350, 32, 80], [620, 470, 38, -15],
    [930, 500, 28, 45], [1200, 560, 34, -35], [1330, 660, 26, 60], [470, 600, 24, 20],
    [1030, 700, 30, -60]
  ];
  var accent = ['<g>'];
  for (var j = 0; j < drifts.length; j++) {
    var d = drifts[j];
    accent.push(mapleShape(d[0], d[1], d[2], d[3], s.petal, p2(0.42 + r() * 0.38)));
  }
  accent.push("</g>");
  return { flora: g.join("") + flora.join(""), accent: accent.join("") };
}

function winterSnow(s) {
  var r = skinRng("winter/snow");
  var g = [];
  /* Two soft snow ridges, then the pine silhouettes. Everything hugs the bottom
     edge, top of the tallest pine stays under 12% of the canvas height.
     Ridges are drawn in OPAQUE blends of the base colour, not with fill-opacity:
     a translucent light shape over the light theme is invisible, and a
     translucent dark shape over the dark theme is equally invisible. */
  /* Two ridges with real height. The old crests peaked at y≈820 — the bottom 18%
     of the canvas — so at cover scale the whole scene fell below the fold and
     winter looked like an empty page. The far ridge now crests around y≈600 and
     the near one around y≈780, giving the snowfield visible mass. */
  /* A third, paler ridge behind the other two. Without it the sky met the snow
     in one flat line and the whole upper half read as empty paper; a distant
     crest gives the eye a horizon and makes the nearer ridges look near. */
  g.push('<path d="M0 1000 L0 470 C120 430 210 496 330 466 C470 432 560 520 690 486 C830 450 930 540 1060 500 C1190 462 1300 548 1420 508 C1500 482 1550 512 1600 492 L1600 1000 Z" fill="' + s.ridgeFar + '" opacity="0.45"/>');
  g.push('<path d="M0 1000 L0 606 C148 566 286 640 442 600 C598 560 706 664 858 622 C1010 580 1102 690 1246 646 C1390 602 1498 682 1600 636 L1600 1000 Z" fill="' + s.ridgeFar + '"/>');
  g.push('<path d="M0 1000 L0 772 C176 740 318 802 482 776 C646 750 758 818 916 792 C1068 766 1192 826 1334 800 C1458 778 1530 812 1600 788 L1600 1000 Z" fill="' + s.ridgeNear + '"/>');

  /* Pine silhouettes. The old version drew each tier with a POSITIVE y for the
     base (y grows downward in SVG), so every tree was a downward triangle — six
     arrows floating on the snow, which is why winter read as "nothing there".
     Origin is the trunk base; a tier now goes UP by negative y, widest at the
     bottom and narrowing to the tip, and the tiers overlap like real branches. */
  var pines = ['<g fill="' + s.branch + '">'];
  /* Larger and pulled up so the treeline sits ON the near ridge (crest ≈ y 780)
     instead of being clipped by the bottom edge. Trees below the ridge crest
     would read as cut off; these stand on the snow with room above them. */
  var spots = [
    [96, 962, 210, 0.92], [300, 984, 150, 0.80], [452, 998, 104, 0.66],
    [1240, 996, 118, 0.70], [1408, 966, 190, 0.88], [1552, 988, 142, 0.78]
  ];
  for (var i = 0; i < spots.length; i++) {
    var p = spots[i];
    var hh = p[2];
    var baseW = hh * 0.40;
    pines.push('<g transform="translate(' + p[0] + ' ' + p[1] + ')" opacity="' + p[3] + '">');
    /* trunk */
    pines.push('<rect x="-2.5" y="' + p2(-hh * 0.16) + '" width="5" height="' + p2(hh * 0.17) + '" rx="1"/>');
    /* three tiers, each a triangle pointing UP, overlapping downward */
    for (var t = 0; t < 3; t++) {
      var top = -hh * (0.30 + t * 0.235);
      var bottom = -hh * (0.02 + t * 0.235);
      var halfW = baseW * (1 - t * 0.26);
      pines.push('<path d="M0 ' + p2(top) + ' L' + p2(-halfW) + ' ' + p2(bottom) +
        ' Q0 ' + p2(bottom + hh * 0.045) + ' ' + p2(halfW) + ' ' + p2(bottom) + ' Z"/>');
    }
    /* snow cap on the top tier */
    pines.push('<path d="M0 ' + p2(-hh * 0.535) + ' L' + p2(-baseW * 0.40) + ' ' + p2(-hh * 0.30) +
      ' Q0 ' + p2(-hh * 0.255) + ' ' + p2(baseW * 0.40) + ' ' + p2(-hh * 0.30) + ' Z" fill="' + s.blossom + '" opacity="0.55"/>');
    pines.push('</g>');
  }
  pines.push("</g>");
  g.push(pines.join(""));

  /* Snow lying on the ridge crests: thin light strokes along the wave tops. */
  g.push('<g fill="none" stroke="' + s.blossom + '" stroke-width="5" stroke-linecap="round" opacity="0.50">' +
    '<path d="M58 616 C146 578 244 626 330 610"/>' +
    '<path d="M520 596 C600 566 662 604 722 616"/>' +
    '<path d="M978 606 C1058 574 1138 622 1218 632"/>' +
    '<path d="M1396 620 C1466 594 1528 626 1578 640"/>' +
  '</g>');

  /* Real six-armed snowflakes instead of dots. A plain circle at this size reads
     as "dust" or a rendering artifact; the six spokes are what says snow. Tiny
     flakes stay dots on purpose — at 2px the arms would just become noise. */
  var accent = ['<g>'];
  for (var k = 0; k < 96; k++) {
    var x = r() * CANVAS_W;
    var y = Math.pow(r(), 1.35) * CANVAS_H * 0.88;
    var rad = 2.4 + r() * 5.2;
    var edge = Math.min(x, CANVAS_W - x) < 330 || y < 240;
    if (!edge && k % 4 !== 0) continue;
    var alpha = p2(0.34 + r() * 0.5);
    if (rad < 4) {
      accent.push('<circle cx="' + p2(x) + '" cy="' + p2(y) + '" r="' + p2(rad * 0.6) + '" fill="' + s.blossom + '" opacity="' + alpha + '"/>');
    } else {
      accent.push(snowflake(x, y, rad, s.blossom, alpha, r() * 60));
    }
  }
  accent.push("</g>");
  return { flora: g.join(""), accent: accent.join("") };
}

var SKIN_BUILDERS = {
  spring: springBranch,
  summer: summerLeaves,
  autumn: autumnMaple,
  winter: winterSnow
};

/* ---------- assembly ---------- */

function skinDefs(s) {
  return '<defs>' +
    '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="' + s.skyTop + '"/>' +
      '<stop offset="44%" stop-color="' + s.sky + '"/>' +
      '<stop offset="100%" stop-color="' + s.sky + '"/>' +
    '</linearGradient>' +
    '<radialGradient id="glowA" gradientUnits="userSpaceOnUse" cx="180px" cy="60px" r="820px">' +
      '<stop offset="0%" stop-color="' + s.bloom + '"/><stop offset="100%" stop-color="rgba(255,255,255,0)"/>' +
    '</radialGradient>' +
    '<radialGradient id="glowB" gradientUnits="userSpaceOnUse" cx="1420px" cy="80px" r="760px">' +
      '<stop offset="0%" stop-color="' + s.bloom + '"/><stop offset="100%" stop-color="rgba(255,255,255,0)"/>' +
    '</radialGradient>' +
    '<radialGradient id="glowC" gradientUnits="userSpaceOnUse" cx="800px" cy="1120px" r="900px">' +
      '<stop offset="0%" stop-color="' + s.bloom + '"/><stop offset="100%" stop-color="rgba(255,255,255,0)"/>' +
    '</radialGradient>' +
    '<radialGradient id="vig" gradientUnits="userSpaceOnUse" cx="800px" cy="470px" r="980px">' +
      '<stop offset="58%" stop-color="rgba(0,0,0,0)"/><stop offset="100%" stop-color="' + s.vignette + '"/>' +
    '</radialGradient>' +
  '</defs>';
}

/* NO width/height on the root <svg> on purpose. With only a viewBox the image gets
   an aspect-ratio intrinsic size (1600x1000) and background-size:cover fills the
   page. Adding width="1600" height="1000" instead pins the intrinsic size to that
   pixel count on high-DPI screens, where the bitmap is then upscaled and soft. */
function buildCanvasSvg(season, mode) {
  var scene = SCENES[season];
  if (!scene) return "";
  var s = mode === "dark" ? scene.dark : scene.light;
  var parts = SKIN_BUILDERS[season](s);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + CANVAS_W + ' ' + CANVAS_H + '" preserveAspectRatio="xMidYMid slice">' +
    skinDefs(s) +
    '<rect width="' + CANVAS_W + '" height="' + CANVAS_H + '" fill="url(#sky)"/>' +
    '<rect width="' + CANVAS_W + '" height="' + CANVAS_H + '" fill="url(#glowA)"/>' +
    '<rect width="' + CANVAS_W + '" height="' + CANVAS_H + '" fill="url(#glowB)"/>' +
    '<rect width="' + CANVAS_W + '" height="' + CANVAS_H + '" fill="url(#glowC)"/>' +
    parts.flora + parts.accent +
    grain(season + mode, s.grain) +
    '<rect width="' + CANVAS_W + '" height="' + CANVAS_H + '" fill="url(#vig)"/>' +
  '</svg>';
}

/* Built lazily and cached: an average skin is ~45KB of SVG, and re-encoding all
   eight on every render would cost more than the particles do. */
var skinCache = {};

function canvasSkinUri(season, mode) {
  var key = season + ":" + mode;
  if (skinCache[key]) return skinCache[key];
  var svg = buildCanvasSvg(season, mode);
  if (!svg) return "";
  var uri = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)
    /* encodeURIComponent leaves "#()" unescaped. '#' starts the fragment and
       "(" / ")" close the CSS url() early — the layer silently renders nothing.
       Escape all three. */
    .replace(/#/g, "%23")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29");
  skinCache[key] = uri;
  return uri;
}

/* Inlined into the client bundle by scripts/build-client.mjs, which replaces the
   import marker with this whole file plus `var skin = SKIN_EXPORT;`. */
var SKIN_EXPORT = {
  SCENES: SCENES,
  SKIN_SEASONS: SKIN_SEASONS,
  buildCanvasSvg: buildCanvasSvg,
  canvasSkinUri: canvasSkinUri
};

var skin = SKIN_EXPORT;

var skin = SKIN_EXPORT;
/* dsh-theme-four-seasons — seasonal palette layer (browser only).
   ---------------------------------------------------------------------------
   DSH's official skin surface is the theme token layer: `ctx.theme.overrideTokens`
   accepts `{ token: { light, dark } }` and nothing but CSS colour strings. So the
   skin is a seasonal tint pushed through the aliased tokens the Host already
   consumes, instead of a picture painted over the page.

   Design rules, each earned from a rejected iteration:

   1. Visible. A tint that sits 2/255 from the page colour reads as "nothing
      changed". Backgrounds here are 30–60 apart from the neutral base.

   2. Gentle. At full saturation the dark palette reached S=81 (autumn) and read
      as syrup. Backgrounds are now held at S<=21 and accents at S<=31: hue
      identifies the season, not intensity.

   3. Accents carry the season. The page fill alone is nearly invisible on a
      large screen; the brand/selected tokens are what the eye actually catches,
      so they keep somewhat more chroma than the backgrounds.

   4. Every token the Host actually paints with is themed, not just the
      backgrounds. Text, borders, status colours, links and the remaining
      surfaces used to fall through to the Host's neutral blue-grey, which read
      as "themed page, unthemed content": cool grey text on a warm page, a
      saturated #22c55e success green against a palette whose maximum chroma is
      0.088, and black-alpha hairlines on a pink surface. The text/border/status
      tokens below are derived from the same hue and chroma budget as the rest,
      so the whole surface reads as one season.

   Contrast is a gate, not a nicety: body text >= 13:1, secondary >= 5.7:1,
   tertiary >= 4.5:1 (AA), button label >= 5.2:1, and the accent doubles as the
   focus-ring colour, so it must clear 3:1 against the page — that is why
   spring's light accent is #a86c7f and not the brighter #c17f90 it used to be.

   Every value is a pair: the Host rejects a bare string on purpose, since a
   single value goes illegible when the user switches colour scheme. */

var SEASONAL_TOKENS = {
  spring: {
    light: {
      "--dsw-alias-bg-base": "#f9ebf6",
      "--dsw-alias-bg-layer-1": "#fef9fd",
      "--dsw-alias-bg-layer-2": "#f5e3f1",
      "--dsw-specific-sidebar-fill": "#f6e6f3",
      "--dsw-alias-border-l1": "rgba(190,120,140,0.22)",
      "--dsw-alias-border-selected": "#e3bbc6",
      "--dsw-alias-brand-primary": "#96566b",
      "--dsw-alias-state-business-primary": "#a86c7f",
      "--dsw-specific-bubble": "#fce9f8",
      "--dsw-specific-bubble-highlight": "#fae0f5",
      "--dsw-specific-input-major": "#fae4f5",
      "--dsw-alias-button-primary-hover": "#8d5667",
      "--dsw-alias-button-ghost-active-fill": "#f5e9ef",
      "--dsw-alias-button-ghost-active-border": "#d8bac4",
      "--dsw-alias-interactive-bg-hover": "rgba(168,102,123,0.08)",
      "--dsw-alias-interactive-bg-active": "rgba(168,102,123,0.14)",
      "--dsw-alias-markdown-code-block": "#f8e8f4",
      "--dsw-alias-markdown-code-block-banner": "#f7e7f3",
      "--dsw-alias-markdown-code-segment-selected": "#fef9fd",
      "--dsw-alias-markdown-code-segment-unselected": "#f7e7f4",
      "--dsw-alias-label-primary": "#221c21",
      "--dsw-alias-label-secondary": "#655562",
      "--dsw-alias-label-tertiary": "#7d6679",
      "--dsw-alias-label-caption": "#7d6679",
      "--dsw-alias-label-primary-foreground": "#fffcff",
      "--dsw-alias-label-on-color": "#fffcff",
      "--dsw-alias-border-l2": "#edd0e7",
      "--dsw-alias-border-l3": "#e3c2dd",
      "--dsw-alias-border-l4": "#d4aecd",
      "--dsw-alias-state-success-primary": "#49745b",
      "--dsw-alias-state-success-tertiary": "#ebf5ef",
      "--dsw-alias-state-warn-primary": "#8f6b3d",
      "--dsw-alias-state-warn-tertiary": "#faf1e6",
      "--dsw-alias-state-error-primary": "#9a5a54",
      "--dsw-alias-state-error-tertiary": "#ffeeec",
      "--dsw-alias-state-business-tertiary": "#ffe7ef",
      "--dsw-alias-button-primary-fill": "#96566b",
      "--dsw-alias-button-info-fill": "#96566b",
      "--dsw-alias-link": "#99546b",
      "--dsw-alias-bg-layer-3": "#ebdde8",
      "--dsw-alias-bg-module-platform": "#ebdde8",
      "--dsw-alias-bg-overlay": "#fff8ff",
      "--dsw-specific-selector": "#f8e8f4",
      "--dsw-specific-menu": "color-mix(in srgb, #fff8ff 72%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#efdbeb",
      "--dsw-specific-sidebar-nav-item-active-accent": "#ffe8ef",
      "--dsw-alias-markdown-citation": "#ebdde8"
    },
    dark: {
      "--dsw-alias-bg-base": "#2a2326",
      "--dsw-alias-bg-layer-1": "#372e31",
      "--dsw-alias-bg-layer-2": "#41363a",
      "--dsw-specific-sidebar-fill": "#231c1f",
      "--dsw-alias-border-l1": "rgba(255,170,190,0.16)",
      "--dsw-alias-border-selected": "#a87483",
      "--dsw-alias-brand-primary": "#f0c6d2",
      "--dsw-alias-state-business-primary": "#e9b1c3",
      "--dsw-specific-bubble": "#33282d",
      "--dsw-specific-bubble-highlight": "#4a323c",
      "--dsw-specific-input-major": "#31242a",
      "--dsw-alias-button-primary-hover": "#d3aeb9",
      "--dsw-alias-button-ghost-active-fill": "#5d4d52",
      "--dsw-alias-button-ghost-active-border": "#836c73",
      "--dsw-alias-interactive-bg-hover": "rgba(240,198,210,0.12)",
      "--dsw-alias-interactive-bg-active": "rgba(240,198,210,0.18)",
      "--dsw-alias-markdown-code-block": "#31292c",
      "--dsw-alias-markdown-code-block-banner": "#3e3337",
      "--dsw-alias-markdown-code-segment-selected": "#342b2e",
      "--dsw-alias-markdown-code-segment-unselected": "#322a2d",
      "--dsw-alias-label-primary": "#f8f1f4",
      "--dsw-alias-label-secondary": "#c7b5bd",
      "--dsw-alias-label-tertiary": "#ad939e",
      "--dsw-alias-label-caption": "#ad939e",
      "--dsw-alias-label-primary-foreground": "#181214",
      "--dsw-alias-label-on-color": "#181214",
      "--dsw-alias-border-l2": "rgba(240,198,210,0.13)",
      "--dsw-alias-border-l3": "rgba(240,198,210,0.19)",
      "--dsw-alias-border-l4": "rgba(240,198,210,0.27)",
      "--dsw-alias-state-success-primary": "#94bca4",
      "--dsw-alias-state-success-tertiary": "#29302b",
      "--dsw-alias-state-warn-primary": "#d2b285",
      "--dsw-alias-state-warn-tertiary": "#322d25",
      "--dsw-alias-state-error-primary": "#ca968e",
      "--dsw-alias-state-error-tertiary": "#352b2a",
      "--dsw-alias-state-business-tertiary": "#362a2d",
      "--dsw-alias-button-primary-fill": "#f0c6d2",
      "--dsw-alias-button-info-fill": "#f0c6d2",
      "--dsw-alias-link": "#e8bbc8",
      "--dsw-alias-bg-layer-3": "#493b41",
      "--dsw-alias-bg-module-platform": "#493b41",
      "--dsw-alias-bg-overlay": "#3a2f34",
      "--dsw-specific-selector": "#493a40",
      "--dsw-specific-menu": "color-mix(in srgb, #3a2f34 90%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#34222a",
      "--dsw-specific-sidebar-nav-item-active-accent": "#362a2d",
      "--dsw-alias-markdown-citation": "#493b41"
    }
  },
  summer: {
    light: {
      "--dsw-alias-bg-base": "#e7f0e7",
      "--dsw-alias-bg-layer-1": "#f7fbf7",
      "--dsw-alias-bg-layer-2": "#dbe8dc",
      "--dsw-specific-sidebar-fill": "#dfece0",
      "--dsw-alias-border-l1": "rgba(90,150,100,0.22)",
      "--dsw-alias-border-selected": "#9fc2a5",
      "--dsw-alias-brand-primary": "#3f6b4c",
      "--dsw-alias-state-business-primary": "#5d8a6a",
      "--dsw-specific-bubble": "#e7f3e7",
      "--dsw-specific-bubble-highlight": "#e0f1e0",
      "--dsw-specific-input-major": "#e3f1e3",
      "--dsw-alias-button-primary-hover": "#355a40",
      "--dsw-alias-button-ghost-active-fill": "#e3ebe4",
      "--dsw-alias-button-ghost-active-border": "#a9bcae",
      "--dsw-alias-interactive-bg-hover": "rgba(63,107,76,0.08)",
      "--dsw-alias-interactive-bg-active": "rgba(63,107,76,0.14)",
      "--dsw-alias-markdown-code-block": "#e3ede3",
      "--dsw-alias-markdown-code-block-banner": "#e0ece1",
      "--dsw-alias-markdown-code-segment-selected": "#f7fbf7",
      "--dsw-alias-markdown-code-segment-unselected": "#e2ece2",
      "--dsw-alias-label-primary": "#1b201b",
      "--dsw-alias-label-secondary": "#516051",
      "--dsw-alias-label-tertiary": "#5d715d",
      "--dsw-alias-label-caption": "#5d715d",
      "--dsw-alias-label-primary-foreground": "#fcfefc",
      "--dsw-alias-label-on-color": "#fcfefc",
      "--dsw-alias-border-l2": "#c8e3c8",
      "--dsw-alias-border-l3": "#b9d7ba",
      "--dsw-alias-border-l4": "#a4c7a5",
      "--dsw-alias-state-success-primary": "#49745b",
      "--dsw-alias-state-success-tertiary": "#ebf5ef",
      "--dsw-alias-state-warn-primary": "#8f6b3d",
      "--dsw-alias-state-warn-tertiary": "#faf1e6",
      "--dsw-alias-state-error-primary": "#9a5a54",
      "--dsw-alias-state-error-tertiary": "#ffeeec",
      "--dsw-alias-state-business-tertiary": "#e4f6e8",
      "--dsw-alias-button-primary-fill": "#3f6b4c",
      "--dsw-alias-button-info-fill": "#3f6b4c",
      "--dsw-alias-link": "#3c6c4a",
      "--dsw-alias-bg-layer-3": "#d4e1d4",
      "--dsw-alias-bg-module-platform": "#d4e1d4",
      "--dsw-alias-bg-overlay": "#f5fff5",
      "--dsw-specific-selector": "#deecde",
      "--dsw-specific-menu": "color-mix(in srgb, #f5fff5 72%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#d6e8d6",
      "--dsw-specific-sidebar-nav-item-active-accent": "#e5f5e8",
      "--dsw-alias-markdown-citation": "#d4e1d4"
    },
    dark: {
      "--dsw-alias-bg-base": "#1e2621",
      "--dsw-alias-bg-layer-1": "#29332c",
      "--dsw-alias-bg-layer-2": "#313d35",
      "--dsw-specific-sidebar-fill": "#171d19",
      "--dsw-alias-border-l1": "rgba(150,230,170,0.15)",
      "--dsw-alias-border-selected": "#5c7f68",
      "--dsw-alias-brand-primary": "#bfe3c7",
      "--dsw-alias-state-business-primary": "#9ed0ab",
      "--dsw-specific-bubble": "#212e26",
      "--dsw-specific-bubble-highlight": "#284332",
      "--dsw-specific-input-major": "#1e2c23",
      "--dsw-alias-button-primary-hover": "#a8c8af",
      "--dsw-alias-button-ghost-active-fill": "#48584e",
      "--dsw-alias-button-ghost-active-border": "#6c8575",
      "--dsw-alias-interactive-bg-hover": "rgba(191,227,199,0.12)",
      "--dsw-alias-interactive-bg-active": "rgba(191,227,199,0.18)",
      "--dsw-alias-markdown-code-block": "#242d27",
      "--dsw-alias-markdown-code-block-banner": "#2e3a32",
      "--dsw-alias-markdown-code-segment-selected": "#263029",
      "--dsw-alias-markdown-code-segment-unselected": "#252e28",
      "--dsw-alias-label-primary": "#eff5f1",
      "--dsw-alias-label-secondary": "#afbfb5",
      "--dsw-alias-label-tertiary": "#8ba293",
      "--dsw-alias-label-caption": "#8ba293",
      "--dsw-alias-label-primary-foreground": "#0f1512",
      "--dsw-alias-label-on-color": "#0f1512",
      "--dsw-alias-border-l2": "rgba(191,227,199,0.13)",
      "--dsw-alias-border-l3": "rgba(191,227,199,0.19)",
      "--dsw-alias-border-l4": "rgba(191,227,199,0.27)",
      "--dsw-alias-state-success-primary": "#94bca4",
      "--dsw-alias-state-success-tertiary": "#29302b",
      "--dsw-alias-state-warn-primary": "#d2b285",
      "--dsw-alias-state-warn-tertiary": "#322d25",
      "--dsw-alias-state-error-primary": "#ca968e",
      "--dsw-alias-state-error-tertiary": "#352b2a",
      "--dsw-alias-state-business-tertiary": "#263129",
      "--dsw-alias-button-primary-fill": "#bfe3c7",
      "--dsw-alias-button-info-fill": "#bfe3c7",
      "--dsw-alias-link": "#b3dabc",
      "--dsw-alias-bg-layer-3": "#36443b",
      "--dsw-alias-bg-module-platform": "#36443b",
      "--dsw-alias-bg-overlay": "#2b352f",
      "--dsw-specific-selector": "#34433a",
      "--dsw-specific-menu": "color-mix(in srgb, #2b352f 90%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#1c2d23",
      "--dsw-specific-sidebar-nav-item-active-accent": "#273129",
      "--dsw-alias-markdown-citation": "#36443b"
    }
  },
  autumn: {
    light: {
      "--dsw-alias-bg-base": "#f8efe5",
      "--dsw-alias-bg-layer-1": "#fdf9f4",
      "--dsw-alias-bg-layer-2": "#f3e8da",
      "--dsw-specific-sidebar-fill": "#f5ecdf",
      "--dsw-alias-border-l1": "rgba(175,125,75,0.22)",
      "--dsw-alias-border-selected": "#d3b392",
      "--dsw-alias-brand-primary": "#8a6344",
      "--dsw-alias-state-business-primary": "#a87f5c",
      "--dsw-specific-bubble": "#fbefe1",
      "--dsw-specific-bubble-highlight": "#f9e8d5",
      "--dsw-specific-input-major": "#f9ebdb",
      "--dsw-alias-button-primary-hover": "#745339",
      "--dsw-alias-button-ghost-active-fill": "#f0e9e1",
      "--dsw-alias-button-ghost-active-border": "#cab9ab",
      "--dsw-alias-interactive-bg-hover": "rgba(138,99,68,0.08)",
      "--dsw-alias-interactive-bg-active": "rgba(138,99,68,0.14)",
      "--dsw-alias-markdown-code-block": "#f6ede1",
      "--dsw-alias-markdown-code-block-banner": "#f5ebdf",
      "--dsw-alias-markdown-code-segment-selected": "#fdf9f4",
      "--dsw-alias-markdown-code-segment-unselected": "#f6ece0",
      "--dsw-alias-label-primary": "#221d18",
      "--dsw-alias-label-secondary": "#665849",
      "--dsw-alias-label-tertiary": "#7d6a55",
      "--dsw-alias-label-caption": "#7d6a55",
      "--dsw-alias-label-primary-foreground": "#fffdfb",
      "--dsw-alias-label-on-color": "#fffdfb",
      "--dsw-alias-border-l2": "#eed6bb",
      "--dsw-alias-border-l3": "#e4c9a9",
      "--dsw-alias-border-l4": "#d5b693",
      "--dsw-alias-state-success-primary": "#49745b",
      "--dsw-alias-state-success-tertiary": "#ebf5ef",
      "--dsw-alias-state-warn-primary": "#8f6b3d",
      "--dsw-alias-state-warn-tertiary": "#faf1e6",
      "--dsw-alias-state-error-primary": "#9a5a54",
      "--dsw-alias-state-error-tertiary": "#ffeeec",
      "--dsw-alias-state-business-tertiary": "#feede0",
      "--dsw-alias-button-primary-fill": "#8a6344",
      "--dsw-alias-button-info-fill": "#8a6344",
      "--dsw-alias-link": "#8c6240",
      "--dsw-alias-bg-layer-3": "#ece0d3",
      "--dsw-alias-bg-module-platform": "#ece0d3",
      "--dsw-alias-bg-overlay": "#fffaef",
      "--dsw-specific-selector": "#f9ebdd",
      "--dsw-specific-menu": "color-mix(in srgb, #fffaef 72%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#efdfcd",
      "--dsw-specific-sidebar-nav-item-active-accent": "#fdede1",
      "--dsw-alias-markdown-citation": "#ece0d3"
    },
    dark: {
      "--dsw-alias-bg-base": "#2b2620",
      "--dsw-alias-bg-layer-1": "#38322a",
      "--dsw-alias-bg-layer-2": "#423b31",
      "--dsw-specific-sidebar-fill": "#241f1a",
      "--dsw-alias-border-l1": "rgba(255,190,130,0.15)",
      "--dsw-alias-border-selected": "#8f7250",
      "--dsw-alias-brand-primary": "#eccfa9",
      "--dsw-alias-state-business-primary": "#d9b986",
      "--dsw-specific-bubble": "#342c22",
      "--dsw-specific-bubble-highlight": "#4b3b27",
      "--dsw-specific-input-major": "#32291e",
      "--dsw-alias-button-primary-hover": "#d0b695",
      "--dsw-alias-button-ghost-active-fill": "#5d5344",
      "--dsw-alias-button-ghost-active-border": "#82725e",
      "--dsw-alias-interactive-bg-hover": "rgba(236,207,169,0.12)",
      "--dsw-alias-interactive-bg-active": "rgba(236,207,169,0.18)",
      "--dsw-alias-markdown-code-block": "#322d26",
      "--dsw-alias-markdown-code-block-banner": "#3f382e",
      "--dsw-alias-markdown-code-segment-selected": "#352f28",
      "--dsw-alias-markdown-code-segment-unselected": "#332d26",
      "--dsw-alias-label-primary": "#f7f3ee",
      "--dsw-alias-label-secondary": "#c4b8aa",
      "--dsw-alias-label-tertiary": "#a99885",
      "--dsw-alias-label-caption": "#a99885",
      "--dsw-alias-label-primary-foreground": "#17130e",
      "--dsw-alias-label-on-color": "#17130e",
      "--dsw-alias-border-l2": "rgba(236,207,169,0.13)",
      "--dsw-alias-border-l3": "rgba(236,207,169,0.19)",
      "--dsw-alias-border-l4": "rgba(236,207,169,0.27)",
      "--dsw-alias-state-success-primary": "#94bca4",
      "--dsw-alias-state-success-tertiary": "#29302b",
      "--dsw-alias-state-warn-primary": "#d2b285",
      "--dsw-alias-state-warn-tertiary": "#322d25",
      "--dsw-alias-state-error-primary": "#ca968e",
      "--dsw-alias-state-error-tertiary": "#352b2a",
      "--dsw-alias-state-business-tertiary": "#352c21",
      "--dsw-alias-button-primary-fill": "#eccfa9",
      "--dsw-alias-button-info-fill": "#eccfa9",
      "--dsw-alias-link": "#e4c59c",
      "--dsw-alias-bg-layer-3": "#4a4136",
      "--dsw-alias-bg-module-platform": "#4a4136",
      "--dsw-alias-bg-overlay": "#383128",
      "--dsw-specific-selector": "#494034",
      "--dsw-specific-menu": "color-mix(in srgb, #383128 90%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#322618",
      "--dsw-specific-sidebar-nav-item-active-accent": "#342c22",
      "--dsw-alias-markdown-citation": "#4a4136"
    }
  },
  winter: {
    light: {
      "--dsw-alias-bg-base": "#e4edf5",
      "--dsw-alias-bg-layer-1": "#f5f9fc",
      "--dsw-alias-bg-layer-2": "#d6e3ef",
      "--dsw-specific-sidebar-fill": "#dbe7f2",
      "--dsw-alias-border-l1": "rgba(110,145,175,0.22)",
      "--dsw-alias-border-selected": "#9dbbd4",
      "--dsw-alias-brand-primary": "#40637f",
      "--dsw-alias-state-business-primary": "#5a819d",
      "--dsw-specific-bubble": "#e1edf8",
      "--dsw-specific-bubble-highlight": "#d6e7f6",
      "--dsw-specific-input-major": "#dceaf6",
      "--dsw-alias-button-primary-hover": "#36536b",
      "--dsw-alias-button-ghost-active-fill": "#e1e9ee",
      "--dsw-alias-button-ghost-active-border": "#a9b9c5",
      "--dsw-alias-interactive-bg-hover": "rgba(64,99,127,0.08)",
      "--dsw-alias-interactive-bg-active": "rgba(64,99,127,0.14)",
      "--dsw-alias-markdown-code-block": "#e0eaf3",
      "--dsw-alias-markdown-code-block-banner": "#dce8f2",
      "--dsw-alias-markdown-code-segment-selected": "#f5f9fc",
      "--dsw-alias-markdown-code-segment-unselected": "#dee9f2",
      "--dsw-alias-label-primary": "#191f23",
      "--dsw-alias-label-secondary": "#4d5d6b",
      "--dsw-alias-label-tertiary": "#576d81",
      "--dsw-alias-label-caption": "#576d81",
      "--dsw-alias-label-primary-foreground": "#fbfeff",
      "--dsw-alias-label-on-color": "#fbfeff",
      "--dsw-alias-border-l2": "#c2def6",
      "--dsw-alias-border-l3": "#b2d2ee",
      "--dsw-alias-border-l4": "#9cc1e1",
      "--dsw-alias-state-success-primary": "#49745b",
      "--dsw-alias-state-success-tertiary": "#ebf5ef",
      "--dsw-alias-state-warn-primary": "#8f6b3d",
      "--dsw-alias-state-warn-tertiary": "#faf1e6",
      "--dsw-alias-state-error-primary": "#9a5a54",
      "--dsw-alias-state-error-tertiary": "#ffeeec",
      "--dsw-alias-state-business-tertiary": "#e4f2ff",
      "--dsw-alias-button-primary-fill": "#40637f",
      "--dsw-alias-button-info-fill": "#40637f",
      "--dsw-alias-link": "#3d6381",
      "--dsw-alias-bg-layer-3": "#cedce8",
      "--dsw-alias-bg-module-platform": "#cedce8",
      "--dsw-alias-bg-overlay": "#f2fdff",
      "--dsw-specific-selector": "#d8e7f4",
      "--dsw-specific-menu": "color-mix(in srgb, #f2fdff 72%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#d2e5f5",
      "--dsw-specific-sidebar-nav-item-active-accent": "#e5f2fe",
      "--dsw-alias-markdown-citation": "#cedce8"
    },
    dark: {
      "--dsw-alias-bg-base": "#1f262b",
      "--dsw-alias-bg-layer-1": "#283038",
      "--dsw-alias-bg-layer-2": "#2e3841",
      "--dsw-specific-sidebar-fill": "#171c21",
      "--dsw-alias-border-l1": "rgba(160,200,235,0.15)",
      "--dsw-alias-border-selected": "#587a92",
      "--dsw-alias-brand-primary": "#c3dcee",
      "--dsw-alias-state-business-primary": "#a3c7de",
      "--dsw-specific-bubble": "#212c34",
      "--dsw-specific-bubble-highlight": "#233b4b",
      "--dsw-specific-input-major": "#1c2932",
      "--dsw-alias-button-primary-hover": "#acc2d1",
      "--dsw-alias-button-ghost-active-fill": "#46525d",
      "--dsw-alias-button-ghost-active-border": "#697883",
      "--dsw-alias-interactive-bg-hover": "rgba(195,220,238,0.12)",
      "--dsw-alias-interactive-bg-active": "rgba(195,220,238,0.18)",
      "--dsw-alias-markdown-code-block": "#242c32",
      "--dsw-alias-markdown-code-block-banner": "#2c353e",
      "--dsw-alias-markdown-code-segment-selected": "#262e35",
      "--dsw-alias-markdown-code-segment-unselected": "#242c33",
      "--dsw-alias-label-primary": "#eff4f8",
      "--dsw-alias-label-secondary": "#adbdc9",
      "--dsw-alias-label-tertiary": "#899faf",
      "--dsw-alias-label-caption": "#899faf",
      "--dsw-alias-label-primary-foreground": "#0f1519",
      "--dsw-alias-label-on-color": "#0f1519",
      "--dsw-alias-border-l2": "rgba(195,220,238,0.13)",
      "--dsw-alias-border-l3": "rgba(195,220,238,0.19)",
      "--dsw-alias-border-l4": "rgba(195,220,238,0.27)",
      "--dsw-alias-state-success-primary": "#94bca4",
      "--dsw-alias-state-success-tertiary": "#29302b",
      "--dsw-alias-state-warn-primary": "#d2b285",
      "--dsw-alias-state-warn-tertiary": "#322d25",
      "--dsw-alias-state-error-primary": "#ca968e",
      "--dsw-alias-state-error-tertiary": "#352b2a",
      "--dsw-alias-state-business-tertiary": "#282f34",
      "--dsw-alias-button-primary-fill": "#c3dcee",
      "--dsw-alias-button-info-fill": "#c3dcee",
      "--dsw-alias-link": "#b8d3e6",
      "--dsw-alias-bg-layer-3": "#333f47",
      "--dsw-alias-bg-module-platform": "#333f47",
      "--dsw-alias-bg-overlay": "#2a343b",
      "--dsw-specific-selector": "#303e47",
      "--dsw-specific-menu": "color-mix(in srgb, #2a343b 90%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#1a2b36",
      "--dsw-specific-sidebar-nav-item-active-accent": "#282f34",
      "--dsw-alias-markdown-citation": "#333f47"
    }
  }
};

/* No SKIN_SEASONS here: seasons-skin.js already declares it, and the build
   inlines both files into ONE scope, so a second copy silently overwrote the
   first. One declaration, in the module that owns the canvas scenes. */

/* ---------- shared UI chrome tokens ----------

   The Host's remaining neutral UI chrome is linked to the seasonal seeds above
   with var()/color-mix() instead of duplicating another 8 copies of every
   colour. The browser resolves these against the active season's light or dark
   block, so both appearance modes and all four seasons stay in lockstep.

   Do not mix with --dsw-alias-bg-base here: canvas mode replaces that token
   with an image gradient, which is not a valid colour for color-mix(). Use
   flat seasonal surfaces such as bg-layer-2 or bg-overlay as the mix anchor.

   Every official COLOUR token that is not a text colour follows the season
   too: status secondaries, diffs, masks, document preview, brand accents,
   illustrations, charts, onboarding gradients and the thinking gradients are
   mapped onto the same seasonal seeds. Text colours (label-*, JSON-tree syntax
   and Shiki highlighting) stay with the Host; their exact values are tuned for
   legibility against many different surfaces. */
var UI_CHROME_TOKENS = {
  /* menus, tooltips and toasts */
  "--dsw-alias-menu-icon": "var(--dsw-alias-label-secondary)",
  "--dsw-menu-surface-fill": "var(--dsw-specific-menu)",
  "--dsw-alias-menu-group-header-fill": "color-mix(in srgb, var(--dsw-alias-bg-overlay) 94%, transparent)",
  "--dsw-alias-tooltip-bg": "color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, #242428)",
  "--dsw-alias-toast-bg": "color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, #242428)",

  /* scrollbars */
  "--dsw-alias-scrollbar-bg-l1": "var(--dsw-alias-border-l3)",
  "--dsw-alias-scrollbar-bg-l2": "var(--dsw-alias-border-l4)",
  "--dsw-alias-scrollbar-hover-l1": "var(--dsw-alias-button-ghost-active-border)",
  "--dsw-alias-scrollbar-hover-l2": "var(--dsw-alias-button-ghost-active-border)",

  /* floating toolbar overlays keep a dark scrim in both appearance modes and
     only take the season's hue, so light-on-dark controls stay readable. */
  "--dsw-alias-button-tool-bar-fill-invisible": "color-mix(in srgb, color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, #1f1f23) 36%, transparent)",
  "--dsw-alias-button-tool-bar-fill": "color-mix(in srgb, color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, #1f1f23) 50%, transparent)",
  "--dsw-alias-button-tool-bar-hover": "color-mix(in srgb, color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, #1f1f23) 60%, transparent)",

  /* buttons and interaction feedback */
  "--dsw-alias-button-contrast-fill": "var(--dsw-alias-label-primary)",
  "--dsw-alias-button-elevated-fill": "var(--dsw-alias-bg-layer-1)",
  "--dsw-alias-button-floating-fill": "var(--dsw-alias-bg-layer-2)",
  "--dsw-alias-button-floating-hover": "var(--dsw-alias-bg-layer-3)",
  "--dsw-alias-button-ghost-active-hover": "var(--dsw-alias-interactive-bg-active)",
  "--dsw-alias-button-info-hover": "var(--dsw-alias-button-primary-hover)",
  "--dsw-alias-button-primary-dimmed": "var(--dsw-alias-button-ghost-active-fill)",
  "--dsw-alias-interactive-bg-hover-accent": "var(--dsw-alias-interactive-bg-active)",
  "--dsw-alias-interactive-bg-hover-solid": "var(--dsw-alias-bg-layer-2)",

  /* macOS vibrancy sidebar. The Host defines these on darwin only, and the
     column paints `sidebar-tint` (a translucent mix of the sidebar fill) rather
     than the opaque `sidebar-fill` — so leaving them unthemed put a cool
     blue-grey wash under the seasonal artwork while the centre column under it
     was the season's own base colour. The two met on a visible seam down the
     sidebar's edge and along its footer.
     Each is a mix of the already-themed sidebar fill, so the season carries
     through without inventing a second palette. */
  "--dsw-specific-sidebar-tint": "color-mix(in srgb, color-mix(in srgb, var(--dsw-specific-sidebar-fill) 97%, var(--dsw-alias-brand-primary)) 40%, transparent)",
  "--dsw-specific-sidebar-wash-top": "color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent)",
  "--dsw-specific-sidebar-wash-top-clear": "color-mix(in srgb, var(--dsw-alias-brand-primary) 0%, transparent)",
  "--dsw-specific-sidebar-wash-bottom": "color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent)",
  "--dsw-specific-sidebar-wash-bottom-clear": "color-mix(in srgb, var(--dsw-alias-brand-primary) 0%, transparent)",

  /* selection, loading, thin borders and small surfaces */
  "--dsw-alias-bg-multi-select": "var(--dsw-alias-bg-layer-2)",
  "--dsw-alias-bg-skeleton": "color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent)",
  "--dsw-alias-border-l2-darkmode-thin": "var(--dsw-alias-border-l1)",
  "--dsw-specific-sidebar-nav-item-hover": "var(--dsw-alias-bg-layer-2)",
  "--dsw-specific-tip": "var(--dsw-alias-bg-layer-2)",
  "--dsw-specific-login-input": "var(--dsw-alias-bg-layer-1)",

  /* lowered-emphasis text and Markdown surfaces. Mix with bg-layer-2 rather
     than bg-base because the latter becomes a gradient in canvas mode. */
  "--dsw-alias-label-dimmed": "color-mix(in srgb, var(--dsw-alias-label-tertiary) 50%, var(--dsw-alias-bg-layer-2))",
  "--dsw-alias-label-primary-dimmed": "color-mix(in srgb, var(--dsw-alias-label-primary) 85%, var(--dsw-alias-bg-layer-2))",
  "--dsw-alias-label-primary-inverted": "var(--dsw-alias-label-primary-foreground)",
  "--dsw-alias-label-shimmer": "color-mix(in srgb, var(--dsw-alias-label-primary) 35%, transparent)",
  "--dsw-alias-markdown-inline-code": "var(--dsw-alias-markdown-code-block-banner)",
  "--dsw-alias-markdown-placeholder": "var(--dsw-alias-markdown-code-block)",
  "--dsw-alias-markdown-tag": "var(--dsw-alias-markdown-code-block)",

  /* Newer Host surfaces: plan/schedule/deliverable cards, the always-dark
     hovercard and the layered illustrations. Each is re-pointed at a seasonal
     surface so a neutral neutral-blue card no longer floats on a tinted page. */
  "--dsw-alias-card-fill": "var(--dsw-alias-bg-layer-1)",
  "--dsw-alias-card-fill-hover": "var(--dsw-alias-bg-layer-2)",
  "--dsw-alias-hovercard-bg": "var(--dsw-alias-toast-bg)",
  "--dsw-alias-hovercard-state-done": "var(--dsw-alias-state-done-primary)",
  "--dsw-alias-hovercard-state-error": "var(--dsw-alias-state-error-primary)",
  "--dsw-alias-illustration-background": "var(--dsw-alias-bg-layer-2)",
  "--dsw-alias-illustration-surface": "var(--dsw-alias-bg-layer-1)",
  "--dsw-alias-illustration-backing": "var(--dsw-alias-bg-layer-3)",
  "--dsw-alias-illustration-detail": "var(--dsw-alias-state-business-primary)",
  "--dsw-alias-illustration-inset": "var(--dsw-alias-bg-layer-2)",
  "--dsw-alias-illustration-shadow": "var(--dsw-alias-bg-layer-3)",
  "--dsw-alias-appearance-selected-border": "color-mix(in srgb, var(--dsw-alias-state-business-primary) 55%, var(--dsw-alias-border-l3))",
  "--dsw-specific-file-upload-track": "var(--dsw-alias-border-l2)",
  "--dsw-specific-sidebar-right-flash": "var(--dsw-alias-state-business-primary)",

  /* State markers and chart categories keep their semantic identity but take
     the season's own accent family instead of the Host's blue/violet/green. */
  "--dsw-alias-state-done-primary": "var(--dsw-alias-state-business-primary)",
  "--dsw-alias-state-error-secondary": "var(--dsw-alias-state-error-primary)",
  "--dsw-alias-state-success-secondary": "var(--dsw-alias-state-success-primary)",
  "--dsw-alias-state-warn-secondary": "var(--dsw-alias-state-warn-primary)",
  "--dsw-alias-state-idle-primary": "var(--dsw-alias-label-tertiary)",
  "--dsw-alias-chart-messages": "var(--dsw-alias-state-business-primary)",
  "--dsw-alias-chart-system": "var(--dsw-alias-state-warn-primary)",
  "--dsw-alias-chart-tools": "var(--dsw-alias-state-success-primary)",
  "--dsw-alias-json-tree-icon": "var(--dsw-alias-label-tertiary)",
  "--dsw-alias-json-tree-hover": "color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent)",
  "--dsw-alias-trajectory-accent": "var(--dsw-alias-state-business-primary)",
  "--dsw-alias-brand-primary-invert": "var(--dsw-alias-label-primary)",
  "--dsw-alias-brand-primary-new-colorprimary-new-color": "var(--dsw-alias-state-business-primary)",

  /* Diff surfaces keep red/green meaning, but in the muted seasonal state
     colours instead of Host green-500/red-600. */
  "--dsw-alias-file-diff-added-bg": "var(--dsw-alias-state-success-tertiary)",
  "--dsw-alias-file-diff-added-gutter": "color-mix(in srgb, var(--dsw-alias-state-success-tertiary) 72%, var(--dsw-alias-bg-layer-1))",
  "--dsw-alias-file-diff-added-marker": "var(--dsw-alias-state-success-primary)",
  "--dsw-alias-file-diff-deleted-bg": "var(--dsw-alias-state-error-tertiary)",
  "--dsw-alias-file-diff-deleted-gutter": "color-mix(in srgb, var(--dsw-alias-state-error-tertiary) 72%, var(--dsw-alias-bg-layer-1))",
  "--dsw-alias-file-diff-deleted-marker": "var(--dsw-alias-state-error-primary)",

  /* Document preview, presentation stage and the inverted overlay borders.
     The stage stays dark in both schemes but is now a seasonal near-black. */
  "--dsw-alias-bg-document-preview": "var(--dsw-alias-bg-layer-1)",
  "--dsw-alias-bg-document-selection": "color-mix(in srgb, var(--dsw-alias-state-business-primary) 40%, transparent)",
  "--dsw-alias-bg-presentation-stage": "color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary))",
  "--dsw-alias-border-inverted": "color-mix(in srgb, var(--dsw-alias-label-primary-foreground) 8%, transparent)",
  "--dsw-alias-border-inverted2": "color-mix(in srgb, var(--dsw-alias-label-primary-foreground) 10%, transparent)",

  /* Onboarding: the accent and its three gradient stops are built from the
     season's brand/link/accent colours rather than the fixed brand blues. */
  "--dsw-alias-onboarding-accent": "var(--dsw-alias-brand-primary)",
  "--dsw-alias-onboarding-card-fill": "color-mix(in srgb, var(--dsw-alias-bg-layer-1) 80%, transparent)",
  "--dsw-alias-onboarding-secondary-fill": "var(--dsw-alias-bg-layer-1)",
  "--dsw-alias-onboarding-checkbox-border": "var(--dsw-alias-border-l3)",
  "--dsw-gradient-onboarding-violet-stops": "var(--dsw-alias-brand-primary) 33.102%, color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, #fff) 50.954%, color-mix(in srgb, var(--dsw-alias-brand-primary) 25%, #fff) 85.326%, var(--dsw-alias-brand-primary)",
  "--dsw-gradient-onboarding-blue-stops": "var(--dsw-alias-state-business-primary) 18.75%, color-mix(in srgb, var(--dsw-alias-state-business-primary) 55%, #fff) 51.78%, color-mix(in srgb, var(--dsw-alias-state-business-primary) 25%, #fff) 86.252%, var(--dsw-alias-state-business-primary)",
  "--dsw-gradient-onboarding-cyan-stops": "var(--dsw-alias-link) 21.154%, color-mix(in srgb, var(--dsw-alias-link) 55%, #fff) 50.954%, color-mix(in srgb, var(--dsw-alias-link) 25%, #fff) 85.326%, var(--dsw-alias-link)",
  "--dsw-linear-gradient-think": "linear-gradient(180deg, var(--dsw-alias-bg-layer-1) 20.19%, transparent 100%)",
  "--dsw-linear-think-select": "linear-gradient(180deg, var(--dsw-alias-bg-layer-2) 20.19%, transparent 100%)"
};

var UI_CHROME_MODES = {
  /* Light mode uses the near-white ink-on-accent colour; dark mode keeps the
     thumb visibly lighter than the off track, as the Host's neutral does. */
  "--dsw-alias-switch-thumb": {
    light: "var(--dsw-alias-label-primary-foreground)",
    dark: "var(--dsw-alias-label-secondary)"
  },

  /* Surfaces whose Host alpha differs between light and dark. */
  "--dsw-alias-card-tile-fill": {
    light: "color-mix(in srgb, var(--dsw-alias-bg-layer-1) 50%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-bg-layer-1) 18%, transparent)"
  },
  "--dsw-alias-interactive-bg-hover-danger": {
    light: "color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-state-error-primary) 15%, transparent)"
  },
  "--dsw-alias-code-diff-added": {
    light: "color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent)"
  },
  "--dsw-alias-code-diff-deleted": {
    light: "color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent)"
  },

  /* Blocking masks: the same alpha ladder as the Host, but the black carries a
     little of the season's accent instead of being neutral grey. */
  "--dsw-alias-bg-mask-1": {
    light: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 24%, transparent)",
    dark: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 50%, transparent)"
  },
  "--dsw-alias-bg-mask-2": {
    light: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 12%, transparent)",
    dark: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 20%, transparent)"
  },
  "--dsw-alias-bg-mask-3": {
    light: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 48%, transparent)",
    dark: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 48%, transparent)"
  },
  "--dsw-alias-bg-mask-photo": {
    light: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 88%, transparent)",
    dark: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 88%, transparent)"
  },
  "--dsw-alias-bg-mask-drop": {
    light: "color-mix(in srgb, var(--dsw-alias-bg-overlay) 70%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-bg-overlay) 70%, transparent)"
  },

  /* macOS sidebar glass is a button material, not the whole column. */
  "--dsw-specific-sidebar-glass-fill": {
    light: "color-mix(in srgb, var(--dsw-alias-bg-layer-1) 55%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-bg-layer-1) 22%, transparent)"
  },
  "--dsw-specific-sidebar-glass-hover": {
    light: "color-mix(in srgb, var(--dsw-alias-bg-layer-2) 40%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-bg-layer-2) 30%, transparent)"
  },
  "--dsw-specific-sidebar-glass-collapsed-fill": {
    light: "color-mix(in srgb, var(--dsw-alias-bg-layer-1) 35%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-bg-layer-1) 22%, transparent)"
  },
  "--dsw-specific-sidebar-glass-collapsed-hover": {
    light: "var(--dsw-alias-interactive-bg-hover)",
    dark: "var(--dsw-alias-interactive-bg-hover)"
  }
};

for (var uiSeason in SEASONAL_TOKENS) {
  for (var uiMode of ["light", "dark"]) {
    var uiPalette = SEASONAL_TOKENS[uiSeason][uiMode];
    for (var uiName in UI_CHROME_TOKENS) uiPalette[uiName] = UI_CHROME_TOKENS[uiName];
    for (var uiModeName in UI_CHROME_MODES) uiPalette[uiModeName] = UI_CHROME_MODES[uiModeName][uiMode];
  }
}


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
/* Field copy for the season-scoped settings.

   Every season has its own two-character noun (春樱 / 夏萤 / 秋枫 / 冬雪), and
   every row is built from it. A winter panel says 冬雪数量; a spring panel says
   春樱数量. The old shared vocabulary ("粒子数量" / "透明度") made the user
   translate "which effect is this knob for?" on every row.

   Format per field: [label, one-line summary, detail]. */

/* Per-season nouns come from SEASON_META in client.template.js, which is
   inlined before this module. Declaring them again here is exactly how the
   five-table drift started, so this file only documents the convention. */

/* One line under the season picker explaining what the chosen season is. */
var SEASON_TAGLINE = {
  spring: "春樱飘落，落地积成薄薄一层，积满会有小动物出来清扫。",
  summer: "夏萤在画面中飘荡、呼吸闪烁，落到底部会短暂停驻再被风吹散。",
  autumn: "秋枫打着旋落下，铺成一层，积满会被风卷走。",
  winter: "冬雪缓缓飘落并在地面堆成雪坡，堆高了会有雪人出来清扫。"
};

/* Per-season field copy, keyed by suffix. The first element is the label; for
   brevity the label is built as `<noun><phrase>` so each season reads naturally:
   冬季 → 冬雪飘落速度, 春季 → 春樱数量. */
var SEASON_FIELD_LABEL = {
  Density: function (n) { return n + "数量"; },
  Size: function (n) { return n + "大小"; },
  Speed: function (n) { return n + "飘落速度"; },
  Opacity: function (n) { return n + "不透明度"; },
  Sway: function (n) { return n + "摆动幅度"; },
  PileSpeed: function (n) { return n + "堆积速度"; },
  ClearAt: function (n) { return "清空" + n + "的时机"; },
  ActorSpeed: function (n) { return "清扫速度"; },
  SkinOpacity: function () { return "背景浓度"; },
  Accumulation: function () { return "落地堆积"; },
  TypingEffect: function () { return "打字时溅出"; },
  FarPercent: function (n) { return "远处" + n + "占比"; },
  MidPercent: function (n) { return "近处" + n + "占比"; }
};

var SEASON_FIELD_HINT = {
  Density: function (n) { return "同时有多少片" + n + "在画面中。"; },
  Size: function (n) { return "每一片" + n + "的尺寸，越大越显眼。"; },
  Speed: function (n) { return n + "下落的速度，1 倍为默认。"; },
  Opacity: function (n) { return n + "有多清晰；越淡越不抢文字。"; },
  Sway: function (n) { return n + "左右飘动的幅度，0 为笔直下落。"; },
  PileSpeed: function (n) { return n + "落到底部后积起来的速度。"; },
  ClearAt: function (n) { return "积到多满会触发清扫，数值越小越常清。"; },
  ActorSpeed: function () { return "清扫者走完整趟的速度。"; },
  SkinOpacity: function (n) { return "这一季背景配色的浓淡，0 为不显示。"; },
  Accumulation: function (n) { return n + "落到底部后是否堆积成一层。"; },
  TypingEffect: function (n) { return "在输入框打字时溅出几片" + n + "，0 为不溅。"; },
  FarPercent: function () { return "大而慢的那一层占的比例。"; },
  MidPercent: function () { return "小而快的那一层占的比例。"; }
};

var SEASON_FIELD_HELP = {
  Density: function (n) { return "数量是倍率：1 倍即默认密度。它会和总上限一起作用——如果同时存在" + n + "太多，先被总上限截住。"; },
  Size: function (n) { return "大小只影响视觉尺寸，不影响数量与速度。" + n + "太小会看不清形状，太大则容易盖住文字。"; },
  Speed: function (n) { return "所有" + n + "共用这一基准，实际速度还会随粒子大小和随机值浮动。"; },
  Opacity: function (n) { return "这是一个乘法倍率：1 倍是默认透明度，调低让" + n + "更含蓄，调高更醒目。"; },
  Sway: function (n) { return "对应风的强弱。" + n + "的左右摆动幅度从这里放大或缩小。"; },
  PileSpeed: function () { return "只在「落地堆积」开启时起作用：越大，落地后堆得越快。"; },
  ClearAt: function (n) { return "堆积达到这个阈值后，清扫者会出场。" + "数值越小越早清扫，越大越久才清一次。"; },
  ActorSpeed: function () { return "清扫者移动的速度。只在有堆积可以清扫时出现。"; },
  SkinOpacity: function (n) { return "本季的背景配色浓淡。0 表示这一季不显示主题色（回到宿主原色），100 为完整季节色。各季独立，互不影响。"; },
  Accumulation: function (n) { return "开启后，" + n + "落地会积成一层并有清扫；关闭则只飘落、落地即消失。"; },
  TypingEffect: function (n) { return "每敲一个键，从输入框上沿溅出这么多" + n + "。拉到 0 即关闭，敲键盘不再溅出，静态特效不受影响；拉到最右为默认的满额。"; },
  FarPercent: function () { return "与「近处占比」一起按比例分配总数量，本项是相对权重而非绝对个数。"; },
  MidPercent: function () { return "与「远处占比」一起按比例分配总数量，本项是相对权重而非绝对个数。"; }
};

/* Shared (genuinely global) settings copy. */
var GLOBAL_HELP = {
  season: ["季节", "决定粒子画的是春樱、夏萤、秋枫还是冬雪。",
    "「跟随季节」按月份自动切换（3–5 月春、6–8 月夏、9–11 月秋、12–2 月冬）；选具体某个季节则锁定不变。背景配色默认跟随这里的季节。"],
  skin: ["纯色背景", "整张页面的底色、卡片、对话气泡与输入框的季节配色。",
    "关掉会退回宿主原生配色，粒子特效照常运行。"],
  skinStyle: ["画布背景", "打开后把该季整张景物画铺在页面底色上，关掉则只推纯色配色。",
    "画布带有枝叶、花簇、雪脊与天光，观感更接近设计稿；与「纯色背景」是两个开关：前者决定铺不铺画，后者决定整体开不开。"],
  scope: ["粒子作用范围", "粒子画在整屏，还是只画在对话区。",
    "「全屏」覆盖整个窗口；「全屏（正文区淡化）」会避开文字所在列；「仅对话区」只在对话面板内出现。"],
  safeStrength: ["正文区淡化强度", "文字所在区域被淡化得有多彻底。",
    "仅在作用范围为「全屏（正文区淡化）」时见效：数值越高，正文区域内的粒子越少、越淡。"],
  overlayPolicy: ["粒子与弹窗的层级", "粒子相对弹窗、菜单、下拉面板的位置。",
    "「智能避让」会跟随宿主弹窗层级自动调整；「压在弹窗下」始终在弹窗之下；「盖在弹窗上」始终在最上层。"],
  reducedMotion: ["减少动态", "是否降低或关闭粒子动画，照顾对动效敏感的人。",
    "「跟随系统」读取系统的“减少动态效果”开关；「强制减少」无论系统设置都停用动画；「忽略」始终完整播放。"],
  maxParticles: ["粒子总数上限", "任何季节下屏幕上最多同时画多少颗粒子。",
    "这是性能保险：先由各季的「数量」决定密度，再受这里的总上限截断。"],
  drawBudget: ["单帧绘制上限", "每帧最多处理多少颗粒子，用来限制单帧开销。",
    "低于粒子总数时，多余的粒子会延后绘制；这是防止低端设备掉帧的保险。"],
  degradeFps: ["低帧率降级阈值", "帧率低于此值时自动减少粒子。",
    "这是性能保护：一旦实测 FPS 跌破该值，插件会临时降低粒子数，回升后再恢复。"]
};

/* Settings page, split into two tabs.

   基础 holds everything global: which season is running, which season the skin
   follows, how the skin is drawn, layout scope, the engine caps, and the entry
   switches. 高级 holds the selected season's own profile — density, size,
   speed, sway, accumulation, clearing, and that season's skin strength — with
   every label built from its two-character noun (冬季 → 冬雪数量).

   The split is by SCOPE, not by importance: a control that changes one season
   only lives in 高级, everything else lives in 基础. */

/* Season metadata lives in client.template.js as SEASON_META and is inlined
   before this module. `label` is kept as an alias of `noun` so the markup
   below reads naturally; there is no second copy of the names. */
var SEASON_META_VIEW = SEASON_META.map(function (m) {
  return { key: m.key, glyph: m.glyph, label: m.noun };
});

/* Resolve "auto" to the calendar season, and pass a concrete season through. */
function resolveSeasonKey(config) {
  if (config.season !== 'auto') return config.season;
  return engine.seasonForDate(new Date());
}

/* Same resolution, but tolerant of a missing config: the group builders run
   before the form is ready and must not throw on an empty object. */
function viewSeasonKey(config) {
  return resolveSeasonKey(config || {});
}

/* ---------- design tokens shared by all controls ---------- */

var fontFamily = 'inherit';

/* Every colour comes from a --dsw-* token, so the page follows the Host palette. */
var colors = {
  primary: 'var(--dsw-alias-label-primary)',
  secondary: 'var(--dsw-alias-label-secondary)',
  tertiary: 'var(--dsw-alias-label-tertiary)',
  border: 'var(--dsw-alias-border-l2)',
  borderStrong: 'var(--dsw-alias-border-l4)',
  fieldBg: 'var(--dsw-alias-bg-layer-3)',
  hover: 'var(--dsw-alias-interactive-bg-hover)',
  accent: 'var(--dsw-alias-state-business-primary)',
  brand: 'var(--dsw-alias-brand-primary)',
  error: 'var(--dsw-alias-state-error-primary)',
  success: 'var(--dsw-alias-state-success-primary)',
  seasonBg: 'var(--dsw-alias-bg-layer-2)',
  pageBg: 'var(--dsw-alias-bg-base)'
};

var type = { label: 13, hint: 12, small: 11, title: 15 };

/* ---------- building blocks ---------- */

function SectionHeading(props) {
  return h('div', { style: { margin: '20px 0 2px' } },
    h('div', { style: { fontSize: type.label + 1, fontWeight: 600, color: colors.primary, lineHeight: '1.5' } }, props.title),
    props.summary ? h('div', { style: { marginTop: '2px', fontSize: type.hint, color: colors.tertiary, lineHeight: '1.5' } }, props.summary) : null);
}

/* Field help, in the Host settings form's pattern: a small "?" button beside the
   label, explanation revealed underneath. */
function HelpButton(props) {
  return h('button', {
    type: 'button',
    'aria-expanded': props.open ? 'true' : 'false',
    'aria-label': '关于' + props.label + '的说明',
    title: '查看说明',
    onClick: props.onClick,
    style: {
      flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: '20px', height: '20px', padding: 0, border: 0, borderRadius: '50%',
      background: props.open ? colors.hover : 'transparent',
      color: props.open ? colors.secondary : colors.tertiary,
      font: 'inherit', fontSize: '11px', lineHeight: '20px', cursor: 'pointer'
    }
  }, '?');
}

function HelpText(props) {
  return h('div', {
    style: { padding: '8px 10px', marginTop: '2px', borderRadius: '8px', background: colors.hover, fontSize: type.hint, lineHeight: '1.65', color: colors.secondary }
  }, props.children);
}

/* Label + hint + control. */
function FieldShell(props) {
  var [helpOpen, setHelpOpen] = React.useState(false);
  return h('div', {
    style: {
      display: 'flex', flexDirection: 'column', gap: '6px', padding: '12px 0',
      borderTop: props.first ? '0' : '0.5px solid ' + colors.border
    }
  },
    h('div', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
      h('label', { style: { fontSize: type.label, fontWeight: 500, lineHeight: '1.5', color: colors.primary } }, props.label),
      props.help ? h(HelpButton, { label: props.label, open: helpOpen, onClick: function () { setHelpOpen(!helpOpen); } }) : null),
    props.hint ? h('div', { style: { fontSize: type.hint, lineHeight: '1.5', color: colors.tertiary } }, props.hint) : null,
    props.help && helpOpen ? h(HelpText, null, props.help) : null,
    props.control);
}

function ValueText(props) {
  return h('span', {
    style: { minWidth: '52px', textAlign: 'right', fontSize: type.hint, fontVariantNumeric: 'tabular-nums', color: colors.secondary, whiteSpace: 'nowrap' }
  }, props.children);
}

function RangeControl(props) {
  return h('input', {
    type: 'range', min: props.min, max: props.max, step: props.step, value: props.value,
    'aria-label': props.label,
    style: { flex: '1 1 auto', width: '100%', height: '20px', margin: 0, accentColor: colors.accent, cursor: 'pointer', background: 'transparent' },
    onChange: function (event) { props.onChange(Number(event.target.value)); }
  });
}

function Toggle(props) {
  var on = !!props.value;
  var disabled = !!props.disabled;
  return h('button', {
    type: 'button', role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': props.label,
    'aria-disabled': disabled ? 'true' : 'false', disabled: disabled,
    onClick: function () { if (disabled) return; props.onChange(!on); },
    style: {
      position: 'relative', flex: '0 0 auto', width: '36px', height: '20px', padding: '2px',
      border: 0, borderRadius: '999px', cursor: disabled ? 'not-allowed' : 'pointer',
      background: on ? colors.brand : 'var(--dsw-alias-border-l3)'
    }
  }, h('span', {
    style: {
      display: 'block', width: '16px', height: '16px', borderRadius: '50%',
      background: on ? 'var(--dsw-alias-label-primary-foreground)' : 'var(--dsw-alias-switch-thumb)',
      transform: on ? 'translateX(16px)' : 'translateX(0px)', transition: 'transform 120ms ease'
    }
  }));
}

function SelectControl(props) {
  return h('select', {
    value: props.value, 'aria-label': props.label,
    style: {
      width: '100%', height: '34px', padding: '0 10px', border: '0.5px solid ' + colors.borderStrong,
      borderRadius: 'var(--dsw-radius-md)', background: colors.fieldBg, color: colors.primary,
      font: 'inherit', fontSize: type.label, lineHeight: '1.5', cursor: 'pointer'
    },
    onChange: function (event) { props.onChange(event.target.value); }
  }, props.options.map(function (option) {
    return h('option', { key: String(option.value), value: String(option.value) }, option.label);
  }));
}

function SegmentedChoice(props) {
  var disabled = !!props.disabled;
  return h('div', {
    role: 'radiogroup', 'aria-label': props.label, 'aria-disabled': disabled ? 'true' : 'false',
    style: { display: 'grid', gridTemplateColumns: 'repeat(' + props.options.length + ', minmax(0, 1fr))', gap: '2px', padding: '4px', borderRadius: 'var(--dsw-radius-md)', background: colors.hover }
  }, props.options.map(function (option) {
    var active = String(option.value) === String(props.value);
    return h('button', {
      key: String(option.value), type: 'button', role: 'radio', 'aria-checked': active ? 'true' : 'false',
      disabled: disabled,
      onClick: function () { if (disabled) return; props.onChange(option.value); },
      style: {
        height: '28px', padding: '0 8px', border: 0, borderRadius: 'var(--dsw-radius-sm)',
        background: active ? 'var(--dsw-alias-bg-layer-1)' : 'transparent',
        boxShadow: active ? 'var(--dsw-elevation-soft)' : 'none',
        color: active ? colors.primary : colors.secondary,
        font: 'inherit', fontSize: type.hint, fontWeight: 500, cursor: disabled ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap',
        opacity: disabled ? 0.55 : 1,
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px'
      }
    },
      option.glyph ? h('span', { style: { fontSize: '13px', lineHeight: 1 } }, option.glyph) : null,
      option.label);
  }));
}

/* DSH's own Appearance row owns this preference; the plugin only offers the
   same light / dark / system choices here and writes through the Host's theme
   service. Keeping it out of plugin Config avoids a second, drifting source
   of truth and makes changes from either settings surface show up in both. */
function HostAppearanceSection() {
  var appearance = useHostAppearance();
  var disabled = !appearance.available;
  return h('div', { style: { marginTop: '4px' } },
    h(SectionHeading, {
      title: '页面外观',
      summary: '与 DSH 自带的「外观」设置一致，作用于整个界面。'
    }),
    h(FieldShell, {
      first: true,
      label: '外观',
      hint: disabled
        ? '当前无法读取宿主的外观设置。'
        : '浅色、深色或跟随系统；与「设置 → 通用 → 外观」保持同步。',
      control: h(SegmentedChoice, {
        label: '页面外观',
        value: appearance.preference,
        options: HOST_APPEARANCE_META.map(function (option) {
          return { value: option.key, label: option.label, glyph: option.glyph };
        }),
        disabled: disabled,
        onChange: function (value) { setHostAppearance(value); }
      })
    })
  );
}

/* ---------- field definitions ---------- */

/* One season's full set of controls, in reading order: how many, how big, how
   fast, how visible, how they move, then accumulate/clear, then the skin tint. */
var SEASON_FIELD_ORDER = [
  'Density', 'Size', 'Speed', 'Opacity', 'Sway',
  'FarPercent', 'MidPercent',
  'PileSpeed', 'ClearAt', 'ActorSpeed',
  'Accumulation', 'TypingEffect', 'SkinOpacity',
  'MaxParticles', 'DrawBudget', 'DegradeFps'
];

var SEASON_FIELD_RANGES = {
  Density: [0.1, 2.5, 0.1, '×'],
  Size: [0.4, 2.2, 0.05, '×'],
  Speed: [0.3, 3, 0.1, '×'],
  Opacity: [0.1, 1.6, 0.05, '×'],
  Sway: [0, 100, 5, '%'],
  FarPercent: [0, 100, 5, '%'],
  MidPercent: [0, 100, 5, '%'],
  PileSpeed: [0.2, 2.5, 0.1, '×'],
  ClearAt: [0.2, 2.5, 0.1, '×'],
  ActorSpeed: [0.3, 2.5, 0.1, '×'],
  SkinOpacity: [0, 100, 1, '%'],
  /* Bounds come from the engine, so the slider cannot drift from the count the
     renderer actually uses. */
  TypingEffect: [0, engine.SPLASH_MAX, 1, ''],
  MaxParticles: [0, 300, 10, ''],
  DrawBudget: [50, 300, 10, ''],
  DegradeFps: [15, 60, 1, 'fps']
};

function seasonFieldDefs(seasonKey) {
  var noun = SEASON_NOUN[seasonKey] || '粒子';
  var out = [];
  SEASON_FIELD_ORDER.forEach(function (suffix) {
    var makeLabel = SEASON_FIELD_LABEL[suffix];
    var makeHint = SEASON_FIELD_HINT[suffix];
    var makeHelp = SEASON_FIELD_HELP[suffix];
    if (!makeLabel) return;
    /* TypingEffect is a range, not a switch: its left end is "off" and its
       right end is the full burst, so one control covers both "is it on" and
       "how much". Only Accumulation remains a plain switch. */
    var isSwitch = suffix === 'Accumulation';
    var label = makeLabel(noun);
    var def = {
      key: seasonKey + suffix, label: label,
      hint: makeHint ? makeHint(noun) : '', help: makeHelp ? makeHelp(noun) : '',
      kind: isSwitch ? 'switch' : 'range'
    };
    if (!isSwitch) {
      var range = SEASON_FIELD_RANGES[suffix];
      if (range) { def.min = range[0]; def.max = range[1]; def.step = range[2]; def.unit = range[3]; }
    }
    out.push(def);
  });
  return out;
}

/* Global (non-seasonal) settings: platform behaviour and engine safety caps. */
function globalGroupDefs(value) {
  var field = function (key) {
    var meta = GLOBAL_HELP[key] || [key, '', ''];
    var def = { key: key, label: meta[0], hint: meta[1], help: meta[2] };
    if (engine.SWITCH_SPECS[key]) {
      /* The on/off strings come from the engine's single spec, never from a
         literal here: a second surface copying the literals is exactly how the
         page once wrote `false` into a string field and stopped working. */
      def.kind = 'switch';
      def.onValue = engine.SWITCH_SPECS[key].on;
      def.offValue = engine.SWITCH_SPECS[key].off;
    } else if (key === 'season') {
      /* Same control the popover uses: five glyph cells, so the two places a
         user can pick a season look and behave alike. */
      def.kind = 'segmented';
      def.options = SEASON_ORDER.map(function (s) {
        return { value: s, label: s === 'auto' ? '自动' : SEASON_NOUN[s], glyph: SEASON_GLYPH[s] };
      });
    } else if (key === 'reducedMotion') {
      def.kind = 'segmented';
    } else if (key === 'scope' || key === 'overlayPolicy' || key === 'reducedMotion') {
      def.kind = 'segmented';
    } else {
      def.kind = 'range';
    }
    if (key === 'scope') def.options = [{ value: 'full', label: '全屏' }, { value: 'safe', label: '正文淡化' }, { value: 'conversation', label: '仅对话区' }];
    if (key === 'overlayPolicy') def.options = [{ value: 'avoid', label: '智能避让' }, { value: 'below', label: '压在下' }, { value: 'above', label: '盖在上' }];
    if (key === 'reducedMotion') def.options = [{ value: 'system', label: '跟随系统' }, { value: 'force', label: '强制减少' }, { value: 'ignore', label: '忽略' }];
    if (key === 'safeStrength') { def.min = 0; def.max = 100; def.step = 5; def.unit = '%'; }
    return def;
  };
  /* 画布背景 is a way of DRAWING the skin, not a second feature, so it is only
     actionable while the skin itself is on. Leaving it clickable while the skin
     is off produced the worst state a switch can have: on, and doing nothing. */
  var skinOn = engine.switchIsOn('skin', value);
  var styleField = field('skinStyle');
  styleField.disabled = !skinOn;
  if (!skinOn) {
    styleField.note = '需要先开启「纯色背景」。';
  } else if (value.skinStyle === 'canvas') {
    /* The wash strength is the single most visible canvas knob, and it lives
       two levels away in 高级. Pointing at it here saves a hunt. */
    styleField.note = '浓度在「高级 → ' + (SEASON_NOUN[viewSeasonKey(value)] || '本季') + ' → 背景浓度」。';
  }

  return [
    { title: '季节判定', summary: '粒子画哪一季。', fields: [field('season')] },
    { title: '背景配置', summary: '页面底色、卡片、气泡与输入框的季节配色。', fields: [field('skin'), styleField] },
    { title: '引擎与布局', summary: '作用范围与粒子层级，这些跨季节共享。', fields: ['scope', 'safeStrength', 'overlayPolicy', 'reducedMotion'].map(field) }
  ];
}

/* ---------- rendering ---------- */

function renderControl(props) {
  var field = props.field, value = props.value, onChange = props.onChange;
  if (field.kind === 'switch') return null;
  if (field.kind === 'select') {
    var options = field.options.map(function (o) { return { value: o, label: field.labels && field.labels[o] || String(o) }; });
    return h(SelectControl, { value: String(value === undefined ? field.options[0] : value), label: field.label, options: options, onChange: function (v) { onChange(field.key, v); } });
  }
  if (field.kind === 'segmented') {
    return h(SegmentedChoice, { value: value, label: field.label, options: field.options, onChange: function (v) { onChange(field.key, v); } });
  }
  var num = value === undefined || value === null ? field.min : Number(value);
  return h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px' } },
    h(RangeControl, { min: field.min, max: field.max, step: field.step, value: num, label: field.label, onChange: function (v) { onChange(field.key, v); } }),
    h(ValueText, null, (Math.round(num * 100) / 100) + (field.unit || '')));
}

function Field(props) {
  var field = props.field;
  var hint = field.hint || '';
  var disabled = !!field.disabled;
  if (field.kind === 'switch') {
    var [helpOpen, setHelpOpen] = React.useState(false);
    return h('div', {
      style: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px',
        padding: '12px 0', borderTop: props.first ? '0' : '0.5px solid ' + colors.border,
        /* Disabled rows stay readable but visibly inert: dimming the whole row
           is the cue, and the note underneath says WHY, so the control never
           looks broken. */
        opacity: disabled ? 0.55 : 1
      }
    },
      h('div', { style: { flex: '1 1 auto', minWidth: 0 } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
          h('label', { style: { fontSize: type.label, fontWeight: 500, lineHeight: '1.5', color: colors.primary } }, field.label),
          field.help ? h(HelpButton, { label: field.label, open: helpOpen, onClick: function () { setHelpOpen(!helpOpen); } }) : null),
        hint ? h('div', { style: { marginTop: '2px', fontSize: type.hint, lineHeight: '1.5', color: colors.tertiary } }, hint) : null,
        field.note ? h('div', { style: { marginTop: '4px', fontSize: type.hint, lineHeight: '1.5', color: colors.tertiary } }, field.note) : null,
        field.help && helpOpen ? h(HelpText, null, field.help) : null),
      /* `skin` and `skinStyle` are STRINGS ('auto'/'off', 'canvas'/'tint'), not
         booleans. Reading them with `!!` made them look on (any non-empty string
         is truthy), but emitting a boolean wrote a value the schema rejects, so
         the switch appeared dead on this page while the popover — which writes
         strings itself — worked. `onValue`/`offValue` map the two shapes. */
      h(Toggle, {
        value: field.onValue ? props.value === field.onValue : !!props.value,
        label: field.label, disabled: disabled,
        onChange: function (v) {
          if (disabled) return;
          props.onChange(field.key, field.onValue ? (v ? field.onValue : field.offValue) : v);
        }
      }));
  }
  return h(FieldShell, {
    first: props.first,
    label: field.label,
    hint: hint,
    help: field.help,
    control: renderControl({ field: field, value: props.value, onChange: props.onChange })
  });
}

function FieldGroup(props) {
  return h('div', { style: { marginTop: '4px' } },
    h(SectionHeading, { title: props.title, summary: props.summary }),
    props.fields.map(function (field, index) {
      return h(Field, { key: field.key, field: field, value: props.value[field.key], onChange: props.onChange, first: index === 0 });
    }));
}

function seasonButtonStyle(active) {
  return {
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', padding: '8px 4px 7px',
    borderRadius: '10px', cursor: 'pointer', font: 'inherit',
    border: '1px solid ' + (active ? colors.accent : 'transparent'),
    background: active ? 'color-mix(in srgb, ' + colors.accent + ' 10%, transparent)' : 'transparent'
  };
}

function ConfigSections(props) {
  var value = props.value || {};
  var onChange = props.onChange;
  var activeSeason = resolveSeasonKey(value);

  /* Which season the settings page is showing. It opens on the active season
     and re-syncs when that changes, so "what I see" follows "what is running". */
  var [viewSeason, setViewSeason] = React.useState(activeSeason);
  var lastSeason = React.useRef(activeSeason);
  React.useEffect(function () {
    if (lastSeason.current === activeSeason) return;
    lastSeason.current = activeSeason;
    setViewSeason(activeSeason);
  }, [activeSeason]);

  var noun = SEASON_NOUN[viewSeason] || '粒子';
  var meta = SEASON_META_VIEW.filter(function (m) { return m.key === viewSeason; })[0] || SEASON_META_VIEW[0];
  var [tab, setTab] = React.useState('basic');

  var tabButton = function (key, label, hint) {
    var active = tab === key;
    return h('button', {
      key: key, type: 'button',
      'aria-selected': active ? 'true' : 'false',
      role: 'tab',
      onClick: function () { setTab(key); },
      style: {
        flex: '1 1 0', padding: '8px 12px 9px', cursor: 'pointer', font: 'inherit',
        background: 'transparent', border: '0', borderBottom: '2px solid ' + (active ? colors.accent : 'transparent'),
        color: active ? colors.primary : colors.tertiary,
        fontWeight: active ? 600 : 400, fontSize: type.label, lineHeight: '1.4',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1px'
      }
    }, label, h('span', { style: { fontSize: type.small, fontWeight: 400, color: colors.tertiary } }, hint));
  };

  /* 高级 edits the season you are LOOKING AT, which is not necessarily the one
     the effect is drawing. Without its own picker, tuning 冬雪 meant first
     switching the live season to winter and then switching it back — and the
     settings page would snap to whatever the calendar said on every remount. */
  var seasonPicker = h('div', { key: 'seasonpick', style: { marginTop: '2px' } },
    h('div', { style: { fontSize: type.hint, lineHeight: '1.55', color: colors.tertiary, marginBottom: '6px' } },
      '正在编辑哪一季。这里只切换编辑对象，不改变当前应用的季节。'),
    h(SegmentedChoice, {
      label: '编辑哪一季',
      value: viewSeason,
      options: SEASON_META_VIEW.map(function (m) { return { value: m.key, label: m.label, glyph: m.glyph }; }),
      onChange: function (v) { setViewSeason(v); }
    }),
    h('div', {
      style: {
        marginTop: '10px', padding: '10px 12px', borderRadius: '10px',
        background: colors.seasonBg, fontSize: type.hint, lineHeight: '1.55', color: colors.secondary
      }
    }, SEASON_TAGLINE[viewSeason] || ''));

  var basicTab = [
    h(HostAppearanceSection, { key: 'appearance' }),
    h('div', { key: 'rest', style: { marginTop: '2px' } },
      globalGroupDefs(value).map(function (group) {
        return h(FieldGroup, { key: group.title, title: group.title, summary: group.summary, fields: group.fields, value: value, onChange: onChange });
      }))
  ];

  var advancedTab = [
    seasonPicker,
    h('div', { key: 'fields', style: { marginTop: '14px' } },
      h(FieldGroup, {
        title: meta.label + ' · ' + noun + '细节',
        summary: '数量、尺寸、速度、堆积与清扫，以及这一季的背景浓度与性能预算。',
        fields: seasonFieldDefs(viewSeason),
        value: value, onChange: onChange
      }))
  ];

  return h('div', null,
    h('div', {
      role: 'tablist',
      style: {
        display: 'flex',
        /* Sticky so the tab you are on stays reachable: the page scrolls, the
           tab strip does not scroll away with it. It needs its own background
           because content scrolls underneath it.

           That background must NOT be a solid colour: canvas mode paints the
           artwork as a background image on the page surfaces, and a solid
           bg-base strip then reads as an opaque band cutting across the
           picture. A translucent wash keeps scrolling content legible without
           hiding the artwork behind it. */
        position: 'sticky', top: 0, zIndex: 2,
        background: 'color-mix(in srgb, ' + colors.pageBg + ' 76%, transparent)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        borderBottom: '0.5px solid ' + colors.border, marginBottom: '4px'
      }
    }, tabButton('basic', '基础', '全局与常用'), tabButton('advanced', '高级', meta.label + '细节')),
    tab === 'basic' ? basicTab : advancedTab
  );
}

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
