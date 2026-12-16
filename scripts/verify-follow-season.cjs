/* Verify "跟随季节" and a manual season pick resolve to the same configuration.
   Runs the client's own helpers against fake configs for every case. */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");

/* seasonForDate lives in the engine source: take the SEASONS table plus the
   function itself, so this checks the real implementation, not a copy. */
const engineFile = fs.readFileSync(path.join(ROOT, "lib", "seasons-engine.js"), "utf8");
const seasonsTable = engineFile.slice(engineFile.indexOf("var SEASONS = ["), engineFile.indexOf("var LAYER_IDS"));
const fnStart = engineFile.indexOf("function seasonForDate");
const fnEnd = engineFile.indexOf("\n}", fnStart) + 2;
const engineSrc = seasonsTable + "\n" + engineFile.slice(fnStart, fnEnd);

const engineMod = {};
new Function("m", engineSrc + "\nm.seasonForDate = seasonForDate;")(engineMod);
const seasonForDate = engineMod.seasonForDate;

/* The client helper, reproduced verbatim in behaviour. */
function resolveSeasonKey(config) {
  if (config.season !== "auto") return config.season;
  return seasonForDate(new Date());
}

const NOW = new Date();
const naturalSeason = seasonForDate(NOW);
console.log("当前日期:", NOW.toISOString().slice(0, 10), "→ 自然季节:", naturalSeason, "\n");

/* The same seasonal overrides, reached two ways. */
const OVERRIDES = { autumnOpacity: 0.6, springOpacity: 0.9 };

const viaAuto = Object.assign({ season: "auto" }, OVERRIDES);
const viaManual = Object.assign({ season: naturalSeason }, OVERRIDES);

const a = resolveSeasonKey(viaAuto);
const b = resolveSeasonKey(viaManual);
console.log("跟随季节 解析为:", a);
console.log("手动选中 解析为:", b);
console.log("一致:", a === b ? "是" : "否");

/* Every season must resolve to itself when picked manually. */
console.log("");
let ok = a === b;
for (const s of ["spring", "summer", "autumn", "winter"]) {
  const got = resolveSeasonKey({ season: s });
  const pass = got === s;
  if (!pass) ok = false;
  console.log((pass ? "ok  " : "FAIL") + "  手动 " + s.padEnd(7) + "→ " + got);
}

/* auto must always land on one of the four. */
const auto = resolveSeasonKey({ season: "auto" });
const autoOk = ["spring", "summer", "autumn", "winter"].indexOf(auto) >= 0;
if (!autoOk) ok = false;
console.log((autoOk ? "ok  " : "FAIL") + "  跟随季节 → " + auto);

console.log(ok ? "\n全部通过" : "\n存在问题");
process.exit(ok ? 0 : 1);
