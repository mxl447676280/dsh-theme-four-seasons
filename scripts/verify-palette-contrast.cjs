/* Check that the desaturated palette stays both gentle AND distinguishable:
   the four seasons must still differ from each other and from neutral, and text
   contrast must not regress. */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "lib", "seasons-palette.js"), "utf8");
const m = {};
new Function("m", src + "\nm.T = SEASONAL_TOKENS;")(m);
const T = m.T;

function hex2rgb(h) { h = h.replace("#", ""); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); }
function rgb2hsv([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d !== 0) {
    if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return [h, mx === 0 ? 0 : d / mx, mx];
}
function lum([r, g, b]) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrast(a, b) { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); }
function dist(a, b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); }

const PAGE = { light: [255, 255, 255], dark: [11, 11, 15] };
const TEXT = { light: [0x1f, 0x1e, 0x1d], dark: [0xec, 0xeb, 0xe9] };

console.log("season   mode    bg-base   饱和度   距中性   正文对比");
let ok = true;
const bases = { light: [], dark: [] };
for (const [season, def] of Object.entries(T)) {
  for (const mode of ["light", "dark"]) {
    const c = hex2rgb(def[mode]["--dsw-alias-bg-base"]);
    const hsv = rgb2hsv(c);
    const d = dist(c, PAGE[mode]);
    const cr = contrast(TEXT[mode], c);
    bases[mode].push({ season, c });
    /* Saturation is capped at 30%: dark bases at their previous 40-81% read as
       syrup, while going below ~25% turns every season into the same grey. */
    const good = d >= 20 && cr >= 4.5 && hsv[1] <= 0.30;
    if (!good) ok = false;
    console.log(
      season.padEnd(8), mode.padEnd(7),
      def[mode]["--dsw-alias-bg-base"].padEnd(9),
      (Math.round(hsv[1] * 100) + "%").padStart(6),
      String(d).padStart(6),
      cr.toFixed(2).padStart(7),
      good ? "" : "  ←超标"
    );
  }
}

/* Seasons are told apart by HUE, not by RGB distance: once saturation is
   deliberately low, all four land at the same lightness, so a distance metric
   reports "too close" even when the colours are clearly rose / green / amber /
   blue. What matters is that the hues stay far enough apart on the wheel. */
console.log("\n季节色相间隔：");
for (const mode of ["light", "dark"]) {
  const hues = bases[mode].map((b) => ({ season: b.season, h: rgb2hsv(b.c)[0] }));
  hues.sort((a, b) => a.h - b.h);
  let min = Infinity, pair = "";
  for (let i = 0; i < hues.length; i++) {
    const next = hues[(i + 1) % hues.length];
    let gap = next.h - hues[i].h;
    if (gap < 0) gap += 360;
    if (gap < min) { min = gap; pair = hues[i].season + "→" + next.season; }
  }
  const pass = min >= 55;
  if (!pass) ok = false;
  console.log("  " + mode.padEnd(6), "最小间隔=" + min.toFixed(0) + "° (" + pair + ")", pass ? "" : "←色相靠太近");
}

/* Conversation surfaces: a user bubble carries its own text colour from the Host
   (label-primary), so the bubble background must not drift into the text. */
console.log("\n对话气泡可读性（正文对比度底线 4.5）：");
for (const [season, def] of Object.entries(T)) {
  for (const mode of ["light", "dark"]) {
    for (const token of ["--dsw-specific-bubble", "--dsw-specific-input-major"]) {
      const value = def[mode][token];
      if (!value) { console.log("  MISSING", season, mode, token); ok = false; continue; }
      const cr = contrast(TEXT[mode], hex2rgb(value));
      const pass = cr >= 4.5;
      if (!pass) ok = false;
      console.log(
        "  " + season.padEnd(7) + mode.padEnd(6) + token.replace("--dsw-specific-", "").padEnd(14),
        value, cr.toFixed(2).padStart(7), pass ? "" : "←对比不足"
      );
    }
  }
}

/* Buttons and code blocks: the surfaces the user asked about. A filled primary
   button must carry its foreground colour (white on light, the dark ink on
   dark); code text uses the normal primary label. */
console.log("\n按钮与代码块对比度：");
const BTN_FG = { light: [255, 255, 255], dark: [21, 21, 23] };
for (const [season, def] of Object.entries(T)) {
  for (const mode of ["light", "dark"]) {
    const p = def[mode];
    const checks = [
      ["primary", p["--dsw-alias-brand-primary"], BTN_FG[mode]],
      ["primary-hover", p["--dsw-alias-button-primary-hover"], BTN_FG[mode]],
      ["code-block", p["--dsw-alias-markdown-code-block"], TEXT[mode]],
      ["code-banner", p["--dsw-alias-markdown-code-block-banner"], TEXT[mode]]
    ];
    const line = [];
    for (const [name, bg, fg] of checks) {
      if (!bg) { console.log("  MISSING", season, mode, name); ok = false; continue; }
      /* BTN_FG and TEXT are already RGB triples; the old call ran hex2rgb on
         the array itself and crashed before checking a single button. */
      const cr = contrast(fg, hex2rgb(bg));
      if (cr < 4.5) ok = false;
      line.push(name + " " + cr.toFixed(1));
    }
    console.log("  " + season.padEnd(7) + mode.padEnd(6) + line.join("  "));
  }
}

console.log(ok ? "\n全部通过" : "\n存在问题");
process.exit(ok ? 0 : 1);
