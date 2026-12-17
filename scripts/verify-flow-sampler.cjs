/* Verify the token-flow sampler contract without a DOM.

   The client feeds the sampler a CUMULATIVE token count and an occupancy
   ratio, then calls evaluate() with no arguments. 0.3.0 passed the per-sample
   delta plus a timestamp as occupancy, which pinned occupancy to 1 and made
   rate meaningless. This script drives the real createFlowSampler from
   lib/seasons-engine.js through the same call shape and asserts the numbers
   move the way the UI depends on. */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const engineFile = fs.readFileSync(path.join(ROOT, "lib", "seasons-engine.js"), "utf8");

/* Take the real implementation, not a copy. */
const start = engineFile.indexOf("function createFlowSampler");
if (start === -1) throw new Error("createFlowSampler not found in lib/seasons-engine.js");
const end = engineFile.indexOf("\n}\n", start) + 3;
/* createFlowSampler uses clamp() and num() from the module's own helper block. */
const clampStart = engineFile.indexOf("function clamp");
const clampEnd = engineFile.indexOf("\n}\n", clampStart) + 3;
const numStart = engineFile.indexOf("function num");
const numEnd = engineFile.indexOf("\n}\n", numStart) + 3;
const source = engineFile.slice(clampStart, clampEnd)
  + "\n" + engineFile.slice(numStart, numEnd)
  + "\n" + engineFile.slice(start, end);

const mod = {};
new Function("m", source + "\nm.createFlowSampler = createFlowSampler; m.clamp = clamp; m.num = num;")(mod);
const createFlowSampler = mod.createFlowSampler;

let failures = 0;
function check(label, ok, detail) {
  console.log((ok ? "  PASS  " : "  FAIL  ") + label + (detail === undefined ? "" : "  " + detail));
  if (!ok) failures++;
}
function round(value) { return Math.round(value * 100) / 100; }

/* A controllable clock, so idle/streaming decisions are deterministic. */
let clock = 1_000_000;
const sampler = createFlowSampler({ windowMs: 30000, idleMs: 6000, now: function () { return clock; } });

console.log("A. 首次 evaluate 不应判为空闲（0.3.0 里 lastProgress 初始为 0，首帧即 idle）");
const first = sampler.evaluate();
check("idle === false", first.idle === false, "idle=" + first.idle);
check("mult 保持 1 附近", Math.abs(first.mult - 1) < 0.2, "mult=" + round(first.mult));

console.log("\nB. 连续累计值 1000 → 1200 → 1600 → … 的速率与倍率");
const cumulativeSeries = [1000, 1200, 1600, 2100, 2700, 3400];
let previousRate = -1;
const rates = [];
const mults = [];
for (let i = 0; i < cumulativeSeries.length; i++) {
  clock += 1000;                       /* one sample per second */
  if (i === 0) sampler.reset(cumulativeSeries[0], 0.1);
  else sampler.update(cumulativeSeries[i], 0.1, clock);
  const state = sampler.evaluate();
  rates.push(round(state.rate));
  mults.push(round(state.mult));
  check("第 " + (i + 1) + " 次 cumulative 正确", sampler.state().cumulative === cumulativeSeries[i], "state.cumulative=" + sampler.state().cumulative);
  if (i === 0) continue;
  check("第 " + (i + 1) + " 次 rate 随流量上升", state.rate > previousRate, "rate=" + round(state.rate) + " (prev " + round(previousRate) + ")");
  check("第 " + (i + 1) + " 次 mult 在合理区间", state.mult >= 0.6 && state.mult <= 1.4 * 1.3, "mult=" + round(state.mult));
  previousRate = state.rate;
}
console.log("  rates = [" + rates.join(", ") + "]");
console.log("  mults = [" + mults.join(", ") + "]");
check("rate 单调上升且不为 0", rates[rates.length - 1] > rates[0] && rates[rates.length - 1] > 0);
check("mult 单调上升（平滑后）", mults[mults.length - 1] > mults[1]);

console.log("\nC. occupancy 语义：occupancy 参与倍率，累计值参与速率");
/* Two identical samplers fed the same token stream, differing only in
   occupancy: the >0.75 branch must be the only reason their mults differ. */
function multForOccupancy(occ) {
  let localClock = 7_000_000;
  const s = createFlowSampler({ now: function () { return localClock; } });
  s.reset(0, occ);
  for (let i = 0; i < 6; i++) {
    localClock += 1000;
    s.update((i + 1) * 300, occ, localClock);
  }
  return s.evaluate();
}
const lowOcc = multForOccupancy(0.1);
const highOcc = multForOccupancy(0.9);
check("occupancy 如实记录 0.1", Math.abs(lowOcc.occupancy - 0.1) < 0.001, "occupancy=" + lowOcc.occupancy);
check("occupancy 如实记录 0.9", Math.abs(highOcc.occupancy - 0.9) < 0.001, "occupancy=" + highOcc.occupancy);
check("同样流量下 occupancy 0.9 的 mult 高于 0.1", highOcc.mult > lowOcc.mult,
  "low=" + round(lowOcc.mult) + " high=" + round(highOcc.mult));
/* A timestamp (> 1) is clamped to 1 by design; the sampler cannot tell it from
   a real ratio, so the CALLER must never pass one. */
const clamped = createFlowSampler({ now: function () { return clock; } });
clamped.reset(0, 0);
clamped.update(10, Date.now(), clock);
check("越界 occupancy 被 clamp 到 1（因此调用方不能传时间戳）", clamped.evaluate().occupancy === 1);

console.log("\nD. 空闲判定：停止上报 6s 后转 idle，mult 逐步收敛到 0.35");
sampler.reset(0, 0);
clock += 1000;
sampler.update(500, 0, clock);
const streamingState = sampler.evaluate();
check("刚有增量时 streaming === true", streamingState.streaming === true);
check("刚有增量时 idle === false", streamingState.idle === false);
clock += 7000;
const idleFirst = sampler.evaluate();
check("7s 无增量后 idle === true", idleFirst.idle === true);
/* mult is exponentially smoothed (25% per evaluation), so one idle evaluation
   only starts the descent. Converging is the contract, not an instant jump. */
let converged = idleFirst.mult;
for (let i = 0; i < 20; i++) converged = sampler.evaluate().mult;
check("idle 持续评估后 mult 收敛到 0.35", Math.abs(converged - 0.35) < 0.02, "mult=" + round(converged));
check("首个 idle 帧不会瞬间跳到 0.35", idleFirst.mult > 0.5, "mult=" + round(idleFirst.mult));

console.log("\nE. windowMs 生效：同样的增量序列，窗口越长速率越低");
function rateWithWindow(windowMs) {
  let localClock = 5_000_000;
  const s = createFlowSampler({ windowMs: windowMs, now: function () { return localClock; } });
  s.reset(0, 0);
  for (let i = 0; i < 6; i++) {
    localClock += 1000;
    s.update((i + 1) * 1000, 0, localClock);
  }
  return s.evaluate().rate;
}
const shortRate = rateWithWindow(2000);
const longRate = rateWithWindow(60000);
check("2s 窗口的 rate 高于 60s 窗口", shortRate > longRate, "2s=" + round(shortRate) + " 60s=" + round(longRate));
check("60s 窗口内 6 个样本全在，rate = 6000/60", Math.abs(longRate - 100) < 0.5, "rate=" + round(longRate));

console.log("\nF. 累计值回退时不产生负速率");
const guard = createFlowSampler({ now: function () { return clock; } });
guard.reset(1000, 0);
clock += 1000;
guard.update(900, 0, clock);
const guarded = guard.evaluate();
check("累计值回退时 rate 不为负", guarded.rate >= 0, "rate=" + round(guarded.rate));
check("累计值如实记录", guard.state().cumulative === 900, "cumulative=" + guard.state().cumulative);

console.log("\n" + (failures === 0 ? "全部通过" : failures + " 项失败"));
process.exit(failures === 0 ? 0 : 1);
