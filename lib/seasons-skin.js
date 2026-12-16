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
