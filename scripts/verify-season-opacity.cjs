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
const code = grab("function effectiveDensity", "function createParticle");
const mod = {};
new Function("m", code + "\nm.effectiveOpacity = effectiveOpacity;")(mod);
const { effectiveOpacity } = mod;

const cases = [
  { name: "全局 1.0，秋季无覆盖", config: { opacityScale: 1, springOpacity: 0, summerOpacity: 0, autumnOpacity: 0, winterOpacity: 0 }, season: "autumn", want: 1 },
  { name: "全局 1.0，秋季覆盖 0.6", config: { opacityScale: 1, springOpacity: 0, summerOpacity: 0, autumnOpacity: 0.6, winterOpacity: 0 }, season: "autumn", want: 0.6 },
  { name: "全局 1.0，冬季覆盖 1.3", config: { opacityScale: 1, springOpacity: 0, summerOpacity: 0, autumnOpacity: 0, winterOpacity: 1.3 }, season: "winter", want: 1.3 },
  { name: "全局 0.8，春季无覆盖", config: { opacityScale: 0.8, springOpacity: 0, summerOpacity: 0, autumnOpacity: 0, winterOpacity: 0 }, season: "spring", want: 0.8 },
  { name: "全局 0.8，夏季覆盖 0.5", config: { opacityScale: 0.8, springOpacity: 0, summerOpacity: 0.5, autumnOpacity: 0, winterOpacity: 0 }, season: "summer", want: 0.5 }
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
