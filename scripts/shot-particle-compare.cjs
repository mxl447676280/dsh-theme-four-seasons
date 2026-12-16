/* Render the four season particle palettes side by side on each scheme's page,
   so "does autumn still look heavier" can be judged by eye as well as numbers. */
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "lib", "seasons-engine.js"), "utf8");

function block(startMark, endMark) {
  const a = src.indexOf(startMark);
  const b = src.indexOf(endMark, a);
  return src.slice(a, b);
}
const mod = {};
new Function("m", block("var PALETTES = {", "var DEFAULTS") + block("var ALPHA_BY_SEASON = {", "/* Effective per-season intensity") +
  "\nm.P=PALETTES; m.A=ALPHA_BY_SEASON;")(mod);
const { P, A } = mod;

const LABEL = { spring: "春 · 樱", summer: "夏 · 萤", autumn: "秋 · 枫", winter: "冬 · 雪" };

function swatches(scheme) {
  const page = scheme === "light" ? "#ffffff" : "#0b0b0f";
  const ink = scheme === "light" ? "#1f1e1d" : "#ecebe9";
  return ["spring", "summer", "autumn", "winter"].map((s) => {
    const c = P[s][scheme];
    const alpha = A[s][scheme].mid + 0.07;
    /* a handful of maple/petal shapes at the particle's real alpha */
    const shapes = [12, 38, 62, 88, 112].map((x, i) =>
      `<div style="position:absolute;left:${x}px;top:${18 + (i % 3) * 22}px;width:16px;height:16px;
        background:${c.body};border:1.5px solid ${c.edge};border-radius:50% 50% 50% 0;
        transform:rotate(${i * 37}deg);opacity:${alpha}"></div>`).join("");
    return `<div style="position:relative;width:170px;height:130px;background:${page};border-radius:8px;overflow:hidden;
        border:1px solid rgba(128,128,128,.25)">
      <div style="position:absolute;left:8px;top:6px;font:11px system-ui;color:${ink};opacity:.75">${LABEL[s]}</div>
      ${shapes}
    </div>`;
  }).join("");
}

const html = `<!doctype html><html><body style="margin:0;padding:12px;background:#808080">
  <div style="display:flex;gap:10px;margin-bottom:12px">${swatches("light")}</div>
  <div style="display:flex;gap:10px">${swatches("dark")}</div>
</body></html>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "autumn-"));
const file = path.join(tmp, "compare.html");
fs.writeFileSync(file, html);
const png = path.join(ROOT, "shots", "particles-autumn-compare.png");

(async () => {
  const proc = spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars",
    "--force-device-scale-factor=2", "--window-size=740,320",
    "--user-data-dir=" + path.join(tmp, "p"),
    "--screenshot=" + png, "file:///" + file.replace(/\\/g, "/")], { stdio: "ignore" });
  await new Promise((r) => proc.on("exit", r));
  console.log(png, fs.existsSync(png) ? fs.statSync(png).size + "B" : "MISSING");
})();
