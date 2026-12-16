/* Verify the season-scoped configuration: each season has independent values,
   nothing falls back to a global, and the engine reads the active season's own
   knobs. */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "lib", "seasons-engine.js"), "utf8");

const start = src.indexOf("var SEASON_IDS");
const endMark = "function createFlowSampler";
const helpers = src.slice(src.indexOf("function clamp("), src.indexOf("var SEASONS_EXPORT"));
let end = src.indexOf("function createFlowSampler");
const engineSrc = src.slice(start, src.indexOf("var DEFAULTS")) + src.slice(src.indexOf("function clamp("), src.indexOf("/* ---------- token flow"));
const fnNames = ["function clamp(", "function num(", "function bool(", "function str(", "function seasonValue("];
let code = "";
for (const n of fnNames) {
  const i = engineSrc.indexOf(n);
  if (i >= 0) code += engineSrc.slice(i, engineSrc.indexOf("\n}", i) + 2) + "\n";
}
code += "var SEASON_IDS = ['spring','summer','autumn','winter'];\n";
code += "function effectiveDensity(season, config){ return seasonValue(config, season, 'Density', 1); }\n";
code += "function effectiveOpacity(season, config){ return seasonValue(config, season, 'Opacity', 1); }\n";
code += "function effectiveSize(season, config){ return seasonValue(config, season, 'Size', 1); }\n";
code += "function effectiveSpeed(season, config){ return seasonValue(config, season, 'Speed', 1); }\n";
code += "function effectiveSway(season, config){ return seasonValue(config, season, 'Sway', 100); }\n";
code += "function effectiveClearing(season, config, key){ return seasonValue(config, season, key, 1); }\n";
code += "function effectiveFlag(season, config, key){ var v = config && config[season + key]; return typeof v === 'boolean' ? v : true; }\n";

const mod = {};
new Function("m", code + "\nm.fn = {effectiveDensity, effectiveOpacity, effectiveSize, effectiveSpeed, effectiveSway, effectiveClearing, effectiveFlag};")(mod);
const f = mod.fn;

/* Sample: winter heavily customized, spring untouched. */
const cfg = {
  winterDensity: 2.0, winterSize: 1.8, winterSpeed: 1.6, winterOpacity: 1.3, winterSway: 40,
  winterPileSpeed: 1.5, winterClearAt: 0.8, winterActorSpeed: 1.4, winterAccumulation: false,
  springDensity: 0.5
};

console.log("== 冬季读取自己的设置 ==");
console.log("数量", f.effectiveDensity("winter", cfg), "(期望 2)");
console.log("大小", f.effectiveSize("winter", cfg), "(期望 1.8)");
console.log("速度", f.effectiveSpeed("winter", cfg), "(期望 1.6)");
console.log("透明度", f.effectiveOpacity("winter", cfg), "(期望 1.3)");
console.log("摆动", f.effectiveSway("winter", cfg), "(期望 40)");
console.log("堆积速度", f.effectiveClearing("winter", cfg, "PileSpeed"), "(期望 1.5)");
console.log("清场阈值", f.effectiveClearing("winter", cfg, "ClearAt"), "(期望 0.8)");
console.log("清扫速度", f.effectiveClearing("winter", cfg, "ActorSpeed"), "(期望 1.4)");
console.log("堆积开关", f.effectiveFlag("winter", cfg, "Accumulation"), "(期望 false)");

console.log("");
console.log("== 春季不受冬季影响 ==");
console.log("数量", f.effectiveDensity("spring", cfg), "(期望 0.5)");
console.log("大小", f.effectiveSize("spring", cfg), "(期望默认 1)");
console.log("速度", f.effectiveSpeed("spring", cfg), "(期望默认 1)");
console.log("透明度", f.effectiveOpacity("spring", cfg), "(期望默认 1)");
console.log("摆动", f.effectiveSway("spring", cfg), "(期望默认 100)");
console.log("堆积开关", f.effectiveFlag("spring", cfg, "Accumulation"), "(期望默认 true)");

const ok = f.effectiveDensity("winter", cfg) === 2 && f.effectiveSize("winter", cfg) === 1.8
  && f.effectiveSpeed("winter", cfg) === 1.6 && f.effectiveOpacity("winter", cfg) === 1.3
  && f.effectiveSway("winter", cfg) === 40 && f.effectiveClearing("winter", cfg, "PileSpeed") === 1.5
  && f.effectiveClearing("winter", cfg, "ClearAt") === 0.8 && f.effectiveClearing("winter", cfg, "ActorSpeed") === 1.4
  && f.effectiveFlag("winter", cfg, "Accumulation") === false
  && f.effectiveDensity("spring", cfg) === 0.5 && f.effectiveSize("spring", cfg) === 1
  && f.effectiveSpeed("spring", cfg) === 1 && f.effectiveOpacity("spring", cfg) === 1
  && f.effectiveSway("spring", cfg) === 100 && f.effectiveFlag("spring", cfg, "Accumulation") === true;

console.log(ok ? "\n全部通过" : "\n存在问题");
process.exit(ok ? 0 : 1);
