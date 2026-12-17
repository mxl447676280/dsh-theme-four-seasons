/* Verify per-season opacity actually reaches the particles.
   Before the fix, createParticle/ensure received the GLOBAL opacityScale, so a
   season's own slider only took effect after a particle wrapped. This checks the
   resolved value the pool is given, for a season override and for the fallback. */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "lib", "seasons-engine.js"), "utf8");

/* Pull the two pure helpers out and run them directly. */
function grab(startMark, endMark) {
  const a = src.indexOf(startMark);
  const b = src.indexOf(endMark, a);
  if (a < 0 || b < 0) throw new Error("missing:" + startMark);
  return src.slice(a, b);
}
/* effectiveOpacity resolves through seasonValue, so that helper comes along. */
function grabFn(name) {
  const a = src.indexOf("function " + name + "(");
  if (a < 0) throw new Error("missing:" + name);
  return src.slice(a, src.indexOf("\n}", a) + 2);
}
const code = grab("function effectiveDensity", "function createParticle") + "\n" + grabFn("seasonValue") + "\n" + grabFn("num");
const mod = {};
new Function("m", code + "\nm.effectiveOpacity = effectiveOpacity;")(mod);
const { effectiveOpacity } = mod;

/* Per-season opacity has no global fallback any more: the value the pool gets
   is that season's own slider, defaulting to 1 when absent. */
const cases = [
  { name: "秋季无覆盖按 1", config: {}, season: "autumn", want: 1 },
  { name: "秋季覆盖 0.6", config: { autumnOpacity: 0.6 }, season: "autumn", want: 0.6 },
  { name: "冬季覆盖 1.3", config: { winterOpacity: 1.3 }, season: "winter", want: 1.3 },
  { name: "春季覆盖 0.8", config: { springOpacity: 0.8 }, season: "spring", want: 0.8 },
  { name: "夏季覆盖 0.5", config: { summerOpacity: 0.5 }, season: "summer", want: 0.5 },
  /* effectiveOpacity itself does not clamp: normalizeConfig is the clamp
     boundary, so a raw config value passes through untouched here. */
  { name: "未归一化时不夹（由 normalizeConfig 负责）", config: { summerOpacity: 2 }, season: "summer", want: 2 },
  { name: "他季不影响本季", config: { winterOpacity: 1.4 }, season: "spring", want: 1 }
];

let ok = true;
for (const c of cases) {
  const got = effectiveOpacity(c.season, c.config);
  const pass = Math.abs(got - c.want) < 1e-9;
  if (!pass) ok = false;
  console.log((pass ? "ok  " : "FAIL") + "  " + c.name.padEnd(26), "->", got, "(期望 " + c.want + ")");
}

/* Confirm the spawn path now passes the per-season value. */
const spawnLine = src.split("\n").find((l) => l.includes("pool.ensure("));
const globalLeak = /pool\.ensure\([^)]*config\.opacityScale/.test(spawnLine || "");
console.log("\npool.ensure 传参:", spawnLine ? spawnLine.trim() : "未找到");
console.log(globalLeak ? "FAIL: 仍在传全局 opacityScale" : "ok: 已改为 effectiveOpacity(season, config)");
if (globalLeak) ok = false;

console.log(ok ? "\n全部通过" : "\n存在问题");
process.exit(ok ? 0 : 1);
