/* Render a conversation mock per season, including bubbles and the composer, so
   "is the dialog themed" is answerable by eye. */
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
  const dark = mode === "dark";
  const ink = dark ? "#ecebe9" : "#1f1e1d";
  const sub = dark ? "#a8a29c" : "#6b6b6b";
  return `<div style="width:330px;border-radius:10px;overflow:hidden;border:1px solid rgba(128,128,128,.3)">
    <div style="background:${t["--dsw-alias-bg-base"]};padding:10px 12px;color:${ink};font:12px/1.6 system-ui">
      <div style="font-size:11px;opacity:.7;margin-bottom:8px">${T[season].label}季 · ${dark ? "深色" : "浅色"}</div>
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <div style="max-width:78%;background:${t["--dsw-specific-bubble"]};padding:7px 11px;border-radius:10px 10px 2px 10px">
          这是我的问题，气泡应该有季节色
        </div>
      </div>
      <div style="margin-bottom:10px;color:${sub}">
        回答用正文色，不放在气泡里。
      </div>
      <div style="display:flex;gap:6px;align-items:center;background:${t["--dsw-specific-input-major"]};border:1px solid ${t["--dsw-alias-border-l1"]};border-radius:9px;padding:7px 10px;color:${sub}">
        输入框…
        <span style="margin-left:auto;width:20px;height:20px;border-radius:50%;background:${t["--dsw-alias-brand-primary"]}"></span>
      </div>
    </div>
  </div>`;
}

const row = (mode) => `<div style="display:flex;gap:10px;margin-bottom:10px">${ORDER.map((s) => card(s, mode)).join("")}</div>`;
const html = `<!doctype html><html><body style="margin:0;padding:14px;background:#bfbfbf">${row("light")}${row("dark")}</body></html>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bubbles-"));
const file = path.join(tmp, "b.html");
fs.writeFileSync(file, html);
const png = path.join(ROOT, "shots", "season-bubbles.png");

(async () => {
  const proc = spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars",
    "--force-device-scale-factor=2", "--window-size=1440,560",
    "--user-data-dir=" + path.join(tmp, "p"),
    "--screenshot=" + png, "file:///" + file.replace(/\\/g, "/")], { stdio: "ignore" });
  await new Promise((r) => proc.on("exit", r));
  console.log(png, fs.existsSync(png) ? fs.statSync(png).size + "B" : "MISSING");
})();
