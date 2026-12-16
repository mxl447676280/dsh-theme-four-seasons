/* Audit the 8 palettes for the surfaces the user asked about: buttons and code
   blocks. Reports which are already seasonal and which are still neutral. */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "lib", "seasons-palette.js"), "utf8");
const m = {};
new Function("m", src + "\nm.T = SEASONAL_TOKENS;")(m);
const T = m.T;

const TOKENS = [
  "--dsw-alias-bg-base", "--dsw-alias-bg-layer-1", "--dsw-alias-bg-layer-2",
  "--dsw-specific-sidebar-fill",
  "--dsw-alias-border-l1", "--dsw-alias-border-selected",
  "--dsw-alias-brand-primary", "--dsw-alias-state-business-primary",
  "--dsw-specific-bubble", "--dsw-specific-bubble-highlight", "--dsw-specific-input-major"
];

/* Surfaces consumed by host components, and whether the palette covers them.
   Sources: design-platform.css + Button.module.css + CodeBlock.module.css. */
const CONSUMED = {
  "button (primary)": ["--dsw-alias-brand-primary→button-primary-fill", "button-primary-hover (neutral)"],
  "button (ghost/outline)": ["interactive-bg-hover (neutral)", "button-ghost-active-fill (neutral)"],
  "code block": ["markdown-code-block (neutral)", "markdown-code-block-banner (neutral)"],
};

console.log("已覆盖 token 数：", TOKENS.filter((t) => T.spring.light[t]).length);

console.log("\n被宿主控件消费但当前未覆盖的 token：");
for (const [group, list] of Object.entries(CONSUMED)) {
  console.log("  " + group + ":");
  list.forEach((x) => console.log("    - " + x));
}

/* Contrast checks for filled buttons: label-primary-foreground on brand-primary. */
function hex(h) { h = h.replace("#", ""); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); }
function rgbStr(s) {
  const m = /rgb\((\d+),\s*(\d+),\s*(\d+)\)/.exec(s);
  return m ? [+m[1], +m[2], +m[3]] : hex(s);
}
function lum([r, g, b]) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrast(a, b) { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); }

const FG = { light: [255, 255, 255], dark: [21, 21, 23] };
console.log("\n主按钮文字对比（label-primary-foreground on brand-primary，底线 4.5）：");
let ok = true;
for (const season of ["spring", "summer", "autumn", "winter"]) {
  for (const mode of ["light", "dark"]) {
    const brand = rgbStr(T[season][mode]["--dsw-alias-brand-primary"]);
    const cr = contrast(FG[mode], brand);
    const pass = cr >= 4.5;
    if (!pass) ok = false;
    console.log("  " + season.padEnd(7) + mode.padEnd(6) + T[season][mode]["--dsw-alias-brand-primary"], cr.toFixed(2).padStart(7), pass ? "" : "←不足");
  }
}
console.log(ok ? "\n主按钮对比全部通过" : "\n存在问题");
