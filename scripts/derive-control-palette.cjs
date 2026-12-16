/* Derive seasonal values for the surfaces that are still neutral:
   buttons (hover / ghost-active / interactive feedback) and code blocks
   (block / banner / segments), from each season's existing palette so the new
   colours stay in the same family.

   Host references (design-platform.css):
     light: button-primary-hover=bluish-750(67,69,74)  code-block=bluish-50 #f9fafb
            code-banner=bluish-50  ghost-active-fill=bluish-100(235,238,242)
            interactive-hover=rgba(38,49,72,.06)
     dark : button-primary-hover=bluish-100(235,238,242) code-block=bluish-900 #1b1b1c
            code-banner=bluish-850 #2c2c2e  ghost-active-fill=bluish-750(67,69,74)
            interactive-hover=rgba(255,255,255,.08) */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "lib", "seasons-palette.js"), "utf8");
const m = {};
new Function("m", src + "\nm.T = SEASONAL_TOKENS;")(m);
const T = m.T;

function hex2rgb(h) { h = h.replace("#", ""); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); }
function rgb2hex(c) { return "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join(""); }
function mix(a, b, t) { return a.map((v, i) => v * (1 - t) + b[i] * t); }
function lum([r, g, b]) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrast(a, b) { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); }
const WHITE = [255, 255, 255], BLACK = [0, 0, 0];

for (const season of ["spring", "summer", "autumn", "winter"]) {
  console.log("\n== " + season + " ==");
  for (const mode of ["light", "dark"]) {
    const p = T[season][mode];
    const base = hex2rgb(p["--dsw-alias-bg-base"]);
    const l1 = hex2rgb(p["--dsw-alias-bg-layer-1"]);
    const l2 = hex2rgb(p["--dsw-alias-bg-layer-2"]);
    const brand = hex2rgb(p["--dsw-alias-brand-primary"]);
    const accent = hex2rgb(p["--dsw-alias-state-business-primary"]);

    /* Code block sits between the page (base) and the raised surfaces. */
    const codeBlock = mode === "light" ? mix(base, l2, 0.32) : mix(base, l1, 0.55);
    const codeBanner = mode === "light" ? mix(base, l2, 0.55) : mix(l2, base, 0.15);
    /* Selected segment in a code block = the raised surface; unselected = block. */
    const segSelected = mode === "light" ? l1 : mix(l1, base, 0.25);
    const segUnselected = mode === "light" ? mix(base, l2, 0.45) : mix(base, l2, 0.35);

    /* Button hover: darken the seasonal brand a touch (host does the same). */
    const hover = mode === "light" ? mix(brand, BLACK, 0.16) : mix(brand, BLACK, 0.12);
    /* Ghost-pill active: faint seasonal tint + seasonal border. */
    const ghostFill = mode === "light" ? mix(l1, brand, 0.11) : mix(l2, brand, 0.16);
    const ghostBorder = mode === "light" ? mix(WHITE, brand, 0.45) : mix(base, brand, 0.45);
    /* Generic hover/active feedback: seasonal hue at low alpha. */
    const hoverBg = mode === "light"
      ? "rgba(" + brand.map((v) => Math.round(v)).join(",") + ",0.08)"
      : "rgba(" + brand.map((v) => Math.round(v)).join(",") + ",0.12)";
    const activeBg = mode === "light"
      ? "rgba(" + brand.map((v) => Math.round(v)).join(",") + ",0.14)"
      : "rgba(" + brand.map((v) => Math.round(v)).join(",") + ",0.18)";

    const label = mode === "light" ? [0x1f, 0x1e, 0x1d] : [0xec, 0xeb, 0xe9];
    console.log("  [" + mode + "]");
    console.log("    code-block              ", rgb2hex(codeBlock), "text contrast", contrast(label, codeBlock).toFixed(2));
    console.log("    code-block-banner       ", rgb2hex(codeBanner), "text contrast", contrast(label, codeBanner).toFixed(2));
    console.log("    code-segment-selected   ", rgb2hex(segSelected));
    console.log("    code-segment-unselected ", rgb2hex(segUnselected));
    console.log("    button-primary-hover    ", rgb2hex(hover), "text contrast", contrast(mode === "light" ? WHITE : [21, 21, 23], hover).toFixed(2));
    console.log("    ghost-active-fill       ", rgb2hex(ghostFill));
    console.log("    ghost-active-border     ", rgb2hex(ghostBorder));
    console.log("    interactive-bg-hover    ", hoverBg);
    console.log("    interactive-bg-active   ", activeBg);
  }
}
