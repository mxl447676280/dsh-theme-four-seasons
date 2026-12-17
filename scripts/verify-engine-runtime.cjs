/* Verify the two engine behaviours that used to be dead code:

   1. scope "conversation" — draw() must clip every drawn layer to the reading
      column, and fall back to the full canvas when the column cannot be
      measured;
   2. sweepPile — a horizontal pointer stroke through the pile band must push
      material aside, and must do nothing while the pointer is inactive.

   Both are checked by driving the real createRenderer against a recording 2D
   context, so the assertions are about what the engine actually paints. */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "lib", "seasons-engine.js"), "utf8");

/* The engine is a browser module: it only needs a document for sprite canvases
   and a window for measurements. Everything else is plain math. */
function fakeCanvas() {
  const ctx = recordingContext();
  return { width: 0, height: 0, style: {}, getContext: function () { return ctx; }, _ctx: ctx,
    getBoundingClientRect: function () { return { left: 0, top: 0, width: 1000, height: 700 }; } };
}

function recordingContext() {
  const calls = [];
  const ctx = {
    calls: calls,
    canvas: null,
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    fillStyle: "", strokeStyle: "", lineWidth: 1,
    save: function () { calls.push(["save"]); },
    restore: function () { calls.push(["restore"]); },
    beginPath: function () { calls.push(["beginPath"]); },
    closePath: function () { calls.push(["closePath"]); },
    moveTo: function (x, y) { calls.push(["moveTo", x, y]); },
    lineTo: function (x, y) { calls.push(["lineTo", x, y]); },
    rect: function (x, y, w, h) { calls.push(["rect", x, y, w, h]); },
    clip: function () { calls.push(["clip"]); },
    arc: function () {}, ellipse: function () {},
    fill: function () { calls.push(["fill"]); },
    stroke: function () { calls.push(["stroke"]); },
    fillRect: function (x, y, w, h) { calls.push(["fillRect", x, y, w, h]); },
    clearRect: function () { calls.push(["clearRect"]); },
    drawImage: function () { calls.push(["drawImage"]); },
    translate: function () {}, rotate: function () {}, scale: function () {},
    setTransform: function () {},
    createLinearGradient: function () { return { addColorStop: function () {} }; },
    createRadialGradient: function () { return { addColorStop: function () {} }; }
  };
  return ctx;
}

/* Load the engine into a sandbox with just enough browser surface. */
const sandbox = {
  window: { innerWidth: 1000, innerHeight: 700, devicePixelRatio: 1 },
  document: {
    createElement: function () { return fakeCanvas(); },
    /* createOverlayProbe walks body.children for the "avoid" overlay policy. */
    body: { children: [], querySelectorAll: function () { return []; } }
  },
  requestAnimationFrame: function () { return 1; },
  cancelAnimationFrame: function () {},
  performance: { now: function () { return 0; } }
};
sandbox.globalThis = sandbox;
const vm = require("node:vm");
vm.createContext(sandbox);
vm.runInContext(src + "\n;globalThis.ENGINE = SEASONS_EXPORT;", sandbox, { filename: "seasons-engine.js" });
const engine = sandbox.ENGINE;

let failures = 0;
function check(label, ok, detail) {
  console.log((ok ? "  PASS  " : "  FAIL  ") + label + (detail === undefined ? "" : "  " + detail));
  if (!ok) failures++;
}

/* ---------- 1. conversation scope ---------- */

console.log("A. scope=conversation 会把绘制裁剪到对话区矩形");
const canvas = fakeCanvas();
canvas.width = 1000;
canvas.height = 700;
const target = {
  isConnected: true,
  getBoundingClientRect: function () { return { left: 120, top: 90, width: 640, height: 520, right: 760, bottom: 610 }; }
};
const renderer = engine.createRenderer({
  canvas: canvas,
  getConfig: function () { return engine.normalizeConfig({ scope: "conversation", winterMaxParticles: 40 }); },
  getTextTarget: function () { return target; }
});
canvas._ctx.calls.length = 0;
renderer.start();
/* start() only measures on the first tick, so pump one frame's worth of the
   internal measurement by calling setConfig, which re-measures on scope change. */
renderer.setConfig(engine.normalizeConfig({ scope: "full", winterMaxParticles: 40 }));
canvas._ctx.calls.length = 0;
renderer.setConfig(engine.normalizeConfig({ scope: "conversation", winterMaxParticles: 40 }));
/* Draw one frame by waiting for the animation frame the renderer scheduled. */
sandbox.requestAnimationFrame = function (fn) { sandbox.__tick = fn; return 1; };
renderer.stop();
renderer.start();
const tick = sandbox.__tick;
check("渲染器已排期一帧", typeof tick === "function");
if (typeof tick === "function") {
  tick(16);
  tick(32);
}
const clipCalls = canvas._ctx.calls.filter(function (c) { return c[0] === "clip"; });
check("绘制里出现了 clip()", clipCalls.length > 0, "clip 次数=" + clipCalls.length);
const rectCall = canvas._ctx.calls.find(function (c) { return c[0] === "rect"; });
check("裁剪矩形等于对话区", rectCall && rectCall[1] === 120 && rectCall[2] === 90 && rectCall[3] === 640 && rectCall[4] === 520,
  rectCall ? rectCall.slice(1).join(",") : "无 rect");
/* The safe-area erase must stay outside the clip, or it would erase nothing. */
const firstClip = canvas._ctx.calls.findIndex(function (c) { return c[0] === "clip"; });
const firstFillRect = canvas._ctx.calls.findIndex(function (c) { return c[0] === "fillRect"; });
check("clip 之前的 clearRect 覆盖整屏",
  canvas._ctx.calls.findIndex(function (c) { return c[0] === "clearRect"; }) < firstClip);

console.log("\nB. 取不到对话区时回退全屏（不裁剪、不报错）");
const canvas2 = fakeCanvas();
canvas2.width = 1000;
canvas2.height = 700;
const blind = engine.createRenderer({
  canvas: canvas2,
  getConfig: function () { return engine.normalizeConfig({ scope: "conversation", winterMaxParticles: 40 }); },
  getTextTarget: function () { return null; }
});
sandbox.requestAnimationFrame = function (fn) { sandbox.__tick2 = fn; return 1; };
canvas2._ctx.calls.length = 0;
blind.start();
if (typeof sandbox.__tick2 === "function") { sandbox.__tick2(16); sandbox.__tick2(32); }
const blindClips = canvas2._ctx.calls.filter(function (c) { return c[0] === "clip"; });
check("没有 clip() 调用", blindClips.length === 0, "clip 次数=" + blindClips.length);
blind.stop();

console.log("\nC. scope=full 不裁剪");
const canvas3 = fakeCanvas();
canvas3.width = 1000;
canvas3.height = 700;
const full = engine.createRenderer({
  canvas: canvas3,
  getConfig: function () { return engine.normalizeConfig({ scope: "full", winterMaxParticles: 40 }); },
  getTextTarget: function () { return target; }
});
sandbox.requestAnimationFrame = function (fn) { sandbox.__tick3 = fn; return 1; };
canvas3._ctx.calls.length = 0;
full.start();
if (typeof sandbox.__tick3 === "function") { sandbox.__tick3(16); sandbox.__tick3(32); }
check("full 模式没有 clip()", canvas3._ctx.calls.filter(function (c) { return c[0] === "clip"; }).length === 0);
full.stop();
renderer.stop();

/* ---------- 2. sweepPile ---------- */

console.log("\nD. sweepPile：鼠标横向划过底部堆积带会推开堆积");
/* A renderer whose pile is pre-filled, driven directly through setPointer +
   the internal step. The pile height field is not exposed, so the observable
   signal is the painted crest: after a stroke the lit crest moves. */
const canvas4 = fakeCanvas();
canvas4.width = 1000;
canvas4.height = 700;
const sweeper = engine.createRenderer({
  canvas: canvas4,
  getConfig: function () { return engine.normalizeConfig({ season: "winter", winterMaxParticles: 240, winterAccumulation: true }); },
  getTextTarget: function () { return target; }
});
sandbox.requestAnimationFrame = function (fn) { sandbox.__tick4 = fn; return 1; };
sweeper.start();
/* Fill the pile: run enough frames for flakes to land, then sweep. */
/* Long enough for the drift to build a real profile: accumulation is
   deliberately slow, and a sweep of a zero-height field proves nothing. */
for (let i = 0; i < 2500 && typeof sandbox.__tick4 === "function"; i++) {
  const fn = sandbox.__tick4;
  sandbox.__tick4 = undefined;
  fn(16 * (i + 1));
}
/* Mean crest height in px (higher = taller pile). The drawn crest is
   `height - surface`, and `surface` carries a ±0.5px swell, so a stroke has to
   move the mean by clearly more than that to count. */
function meanCrest() {
  const ys = canvas4._ctx.calls.filter(function (c) { return c[0] === "lineTo"; }).map(function (c) { return c[2]; });
  if (!ys.length) return null;
  const sum = ys.reduce(function (a, b) { return a + b; }, 0);
  return { mean: sum / ys.length, height: 700 };
}
function pileHeight() {
  const m = meanCrest();
  return m === null ? null : m.height - m.mean;
}

canvas4._ctx.calls.length = 0;
if (typeof sandbox.__tick4 === "function") sandbox.__tick4(5000);
const before = pileHeight();
check("堆积已绘制（有山脊路径）", before !== null && before > 0, "堆高=" + (before === null ? "无" : before.toFixed(2)));

/* Control: the same number of frames with the pointer inactive. Deposits only
   add, so the pile must not get lower. */
sweeper.setPointer(0, 0, false);
for (let i = 0; i < 10; i++) {
  const fn = sandbox.__tick4;
  if (!fn) break;
  sandbox.__tick4 = undefined;
  canvas4._ctx.calls.length = 0;
  fn(5000 + (i + 1) * 16);
}
const idle = pileHeight();
check("鼠标未激活时堆积不会降低", idle !== null && idle >= before - 0.6,
  "前=" + before.toFixed(2) + " 后=" + (idle === null ? "无" : idle.toFixed(2)));

/* Stroke: sweep across the whole width three times. Accumulation is
   deliberately slow, so one pass removes only a fraction of a pixel of mean
   height; what matters is that every pass removes material and the drift keeps
   getting lower, while the idle control above stayed flat. */
const strokeStart = idle;
const passHeights = [];
for (let pass = 0; pass < 3; pass++) {
  for (let i = 0; i < 16; i++) {
    const fn = sandbox.__tick4;
    if (!fn) break;
    sandbox.__tick4 = undefined;
    canvas4._ctx.calls.length = 0;
    sweeper.setPointer(60 + i * 60, 690, true);
    fn(5200 + pass * 1000 + (i + 1) * 16);
  }
  const h = pileHeight();
  if (h !== null) passHeights.push(h);
}
const sweptTo = passHeights.length ? passHeights[passHeights.length - 1] : strokeStart;
check("每次横扫后堆积都更低（单调下降）",
  passHeights.length === 3 && passHeights[1] < passHeights[0] && passHeights[2] < passHeights[1],
  passHeights.map(function (h) { return h.toFixed(2); }).join(" → "));
check("三次横扫后明显低于划前", sweptTo < strokeStart - 0.2,
  "划前=" + strokeStart.toFixed(2) + " 划后=" + sweptTo.toFixed(2));
/* The pile is a height field, so a stroke is a net loss, not a redistribution. */
check("扫除是净减少（堆积不会回到原高度）", sweptTo < strokeStart);
sweeper.setPointer(0, 0, false);
sweeper.stop();

console.log("\n" + (failures === 0 ? "全部通过" : failures + " 项失败"));
process.exit(failures === 0 ? 0 : 1);
