/* Render the four seasonal palettes as page swatches, so "can I tell them apart"
   is answerable by eye. Uses the same token values the layer pushes — including
   the text, border and status tokens, which are seasonal too. */
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "lib", "seasons-palette.js"), "utf8");
const m = {};
new Function("m", src + "\nm.T = SEASONAL_TOKENS;")(m);
const T = m.T;
const ORDER = ["spring", "summer", "autumn", "winter"];

function card(season, mode) {
  const t = T[season][mode];
  const ink = t["--dsw-alias-label-primary"];
  const sub = t["--dsw-alias-label-secondary"];
  const ter = t["--dsw-alias-label-tertiary"];
  const on = t["--dsw-alias-label-on-color"];
  return `<div style="width:250px;border-radius:10px;overflow:hidden;border:1px solid ${t["--dsw-alias-border-l2"]}">
    <div style="background:${t["--dsw-alias-bg-base"]};padding:12px 14px;color:${ink};font:13px/1.7 system-ui">
      <b style="font-size:14px">${T[season].label}季 · ${mode === "light" ? "浅色" : "深色"}</b>
      <div style="color:${sub}">次要文字 label-secondary</div>
      <div style="color:${ter}">三级文字 label-tertiary</div>
      <div style="margin-top:8px;padding:7px 10px;border-radius:7px;background:${t["--dsw-alias-bg-layer-1"]};border:1px solid ${t["--dsw-alias-border-l2"]}">
        卡片层 layer-1
      </div>
      <div style="margin-top:6px;display:flex;gap:6px">
        <span style="padding:3px 9px;border-radius:5px;background:${t["--dsw-specific-sidebar-fill"]};font-size:11px">侧栏</span>
        <span style="padding:3px 9px;border-radius:5px;background:${t["--dsw-alias-button-primary-fill"]};color:${on};font-size:11px">按钮</span>
        <span style="padding:3px 9px;border-radius:5px;border:1.5px solid ${t["--dsw-alias-border-selected"]};font-size:11px">选中</span>
      </div>
      <div style="margin-top:6px;display:flex;gap:6px;font-size:11px">
        <span style="padding:2px 8px;border-radius:5px;background:${t["--dsw-alias-state-success-tertiary"]};color:${t["--dsw-alias-state-success-primary"]}">成功</span>
        <span style="padding:2px 8px;border-radius:5px;background:${t["--dsw-alias-state-warn-tertiary"]};color:${t["--dsw-alias-state-warn-primary"]}">警告</span>
        <span style="padding:2px 8px;border-radius:5px;background:${t["--dsw-alias-state-error-tertiary"]};color:${t["--dsw-alias-state-error-primary"]}">错误</span>
      </div>
      <div style="margin-top:6px;font-size:11px;color:${t["--dsw-alias-link"]}">链接 · 焦点环</div>
    </div>
  </div>`;
}

const row = (mode) => `<div style="display:flex;gap:10px;margin-bottom:10px">${ORDER.map((s) => card(s, mode)).join("")}</div>`;
const html = `<!doctype html><html><body style="margin:0;padding:14px;background:#cfcfcf">${row("light")}${row("dark")}</body></html>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "seasoncards-"));
const file = path.join(tmp, "cards.html");
fs.writeFileSync(file, html);
const png = path.join(ROOT, "shots", "season-palettes.png");

(async () => {
  const proc = spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars",
    "--force-device-scale-factor=2", "--window-size=1080,470",
    "--user-data-dir=" + path.join(tmp, "p"),
    "--screenshot=" + png, "file:///" + file.replace(/\\/g, "/")], { stdio: "ignore" });
  await new Promise((r) => proc.on("exit", r));
  console.log(png, fs.existsSync(png) ? fs.statSync(png).size + "B" : "MISSING");
})();
