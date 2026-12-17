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
