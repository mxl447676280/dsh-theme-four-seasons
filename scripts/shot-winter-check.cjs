/* Render the winter canvas alone at full opacity to check the pine orientation
   and the snowflake shapes — independent of any Host compositing. */
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ROOT = path.resolve(__dirname, "..");
const bundle = fs.readFileSync(path.join(ROOT, "lib", "client.js"), "utf8");
const start = bundle.indexOf("/* dsh-theme-four-seasons — canvas skin art");
const tail = bundle.indexOf("/* Inlined into the client bundle", start);
const mod = { exports: {} };
new Function("module", bundle.slice(start, tail) + "\nmodule.exports = { canvasSkinUri: canvasSkinUri };")(mod);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "winter-"));
(async () => {
  for (const mode of ["light", "dark"]) {
    const uri = mod.exports.canvasSkinUri("winter", mode);
    const html = path.join(tmp, mode + ".html");
    fs.writeFileSync(html, `<!doctype html><html><body style="margin:0">
      <div style="width:1600px;height:1000px;background-image:url('${uri}');background-size:cover;background-position:center"></div>
    </body></html>`);
    const png = path.join(ROOT, "shots", `winter-check-${mode}.png`);
    const proc = spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars",
      "--force-device-scale-factor=1", "--window-size=1600,1000",
      "--user-data-dir=" + path.join(tmp, "p" + mode),
      "--screenshot=" + png, "file:///" + html.replace(/\\/g, "/")], { stdio: "ignore" });
    await new Promise((r) => proc.on("exit", r));
    console.log(mode, fs.existsSync(png) ? fs.statSync(png).size + "B" : "MISSING");
  }
})();
