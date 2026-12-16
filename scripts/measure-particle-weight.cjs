/* Compute the on-screen weight of each season's particles: how dark a particle
   actually reads once its colour AND its alpha are combined with the page.

   Composited colour = mix(particle, page, alpha); its contrast against the page
   is what the eye calls "dark". This separates the two causes of the autumn
   complaint: colour too dark, or alpha too low. */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "lib", "seasons-engine.js"), "utf8");

function block(startMark, endMark) {
  const a = src.indexOf(startMark);
  const b = src.indexOf(endMark, a);
  return src.slice(a, b);
}
const pal = block("var PALETTES = {", "var DEFAULTS");
const alpha = block("var ALPHA_BY_SEASON = {", "/* Effective per-season intensity");
const mod = {};
new Function("m", pal + alpha + "\nm.P=PALETTES; m.A=ALPHA_BY_SEASON;")(mod);
const { P, A } = mod;

function hex(h) { h = h.replace("#", ""); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function lum([r, g, b]) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrast(a, b) { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); }
function mix(fg, bg, a) { return fg.map((v, i) => v * a + bg[i] * (1 - a)); }

const PAGE = { light: [255, 255, 255], dark: [11, 11, 15] };

for (const scheme of ["light", "dark"]) {
  console.log("\n== " + scheme + " · 实际观感（颜色 × 透明度 合成后对底对比）==");
  const rows = [];
  for (const season of ["spring", "summer", "autumn", "winter"]) {
    const c = P[season][scheme];
    const a = A[season][scheme];
    const body = hex(c.body);
    /* use the mid layer with its typical +half-spread alpha */
    const alphaMid = a.mid + 0.07;
    const composited = mix(body, PAGE[scheme], alphaMid);
    rows.push({ season, body: c.body, alphaMid, contrast: contrast(composited, PAGE[scheme]) });
  }
  rows.sort((x, y) => y.contrast - x.contrast);
  for (const r of rows) {
    console.log(
      r.season.padEnd(8),
      "body=" + r.body.padEnd(9),
      "alpha=" + r.alphaMid.toFixed(2),
      "合成后对比=" + r.contrast.toFixed(2) + ":1"
    );
  }
  const c = rows.map((r) => r.contrast);
  console.log("最强→最弱跨度:", Math.max(...c).toFixed(2), "→", Math.min(...c).toFixed(2));
}
