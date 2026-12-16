const fs = require("node:fs");
const vm = require("node:vm");
const code = fs.readFileSync(process.argv[2], "utf8");

function makeCtx() {
  const noop = () => {};
  const api = {
    canvas: {}, globalAlpha: 1, fillStyle: "", strokeStyle: "", lineWidth: 1, lineCap: "", filter: "", globalCompositeOperation: "",
    setTransform: noop, save: noop, restore: noop, beginPath: noop, closePath: noop,
    moveTo: noop, lineTo: noop, arc: noop, ellipse: noop, translate: noop, rotate: noop, scale: noop,
    clearRect: noop, stroke: noop, fillRect: noop, fill: noop, measureText: () => ({ width: 0 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    drawImage: noop
  };
  return new Proxy(api, { get(t, k) { return k in t ? t[k] : noop; }, set(t, k, v) { t[k] = v; return true; } });
}

let rafCb = null;
const sandbox = {
  window: { innerWidth: 1600, innerHeight: 900, devicePixelRatio: 1,
    matchMedia: () => ({ matches: false, addEventListener(){}, removeEventListener(){} }),
    addEventListener(){}, removeEventListener(){} },
  document: {
    body: { children: [], hasAttribute: () => false },
    createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => makeCtx() }),
    querySelector: () => null,
    documentElement: { hasAttribute: () => false },
    addEventListener(){}, removeEventListener(){}
  },
  getComputedStyle: () => ({ display: "block", visibility: "visible", position: "static", zIndex: "0" }),
  requestAnimationFrame: (cb) => { rafCb = cb; return 1; },
  cancelAnimationFrame: () => {},
  Math, Date, JSON, console, isFinite, parseInt, parseFloat, Number, String, Object, Array, Set, Map,
  performance: { now: () => Date.now() }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(code, sandbox, { filename: "engine.js" });
const engine = sandbox.engine || sandbox.SEASONS_EXPORT;

const W = 1600, H = 900;
function newRenderer() {
  const canvas = { width: 0, height: 0, style: {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }),
    getContext: () => makeCtx() };
  const cfg = { enabled: true, season: "winter", densityScale: 1, maxParticles: 180,
    scope: "full", overlayPolicy: "off", safeStrength: 0, fallSpeed: 1, swayAmount: 100,
    farPercent: 55, midPercent: 45, drawBudget: 240, traceGrowth: 1, degradeFps: 45,
    sampleInterval: 500, reducedMotion: "ignore", typingEffect: true };
  const r = engine.createRenderer({ canvas, getConfig: () => cfg, getTextTarget: () => null });
  r.resize();
  r.start();
  return r;
}

let t = 0;
function frame() { const cb = rafCb; rafCb = null; if (cb) cb(t += 16); }

const r = newRenderer();

console.log("initial: " + JSON.stringify(r.stats()));

for (let i = 0; i < 400; i++) frame();
const s1 = r.stats();
console.log("after 400 frames: pileTotal=" + s1.pileTotal + " actor=" + s1.actor);

let sawActor = false, clearedAt = -1;
for (let i = 0; i < 30000; i++) {
  frame();
  const s = r.stats();
  if (s.actor !== null) sawActor = true;
  if (sawActor && s.actor === null && s.pileTotal === 0) { clearedAt = i; break; }
}
console.log("clear cycle: sawActor=" + sawActor + " clearedAtFrame=" + clearedAt + " final=" + JSON.stringify(r.stats()));

for (let i = 0; i < 300; i++) frame();
console.log("post-clear regrowth: " + JSON.stringify(r.stats()));
// ---- summer switch test ----
{
  r.setConfig({ enabled: true, season: "summer", densityScale: 1, maxParticles: 180, scope: "full", overlayPolicy: "off", safeStrength: 0, fallSpeed: 1, swayAmount: 100, farPercent: 55, midPercent: 45, drawBudget: 240, traceGrowth: 1, degradeFps: 45, sampleInterval: 500, reducedMotion: "ignore", typingEffect: true, accumulation: true, pileSpeed: 1, clearAt: 1, actorSpeed: 1 });
  let maxFireflies = 0;
  let t0 = t;
  for (let i = 0; i < 6000; i++) {
    frame(t += 16);
    const s = r.stats();
    if (s.pileTotal > 100) { console.log("BUG: pileTotal exploded to " + s.pileTotal + " at frame " + i); break; }
    if (s.fireflies > maxFireflies) maxFireflies = s.fireflies;
  }
  console.log("summer 6000 frames: fireflies=" + maxFireflies + " pileTotal=" + r.stats().pileTotal + " (no freeze)");
}
// ---- quick trigger test with current build ----
{
  const r2 = newRenderer();
  let saw = false, cleared = false, peakPile = 0;
  for (let i = 0; i < 30000; i++) {
    frame();
    const s = r2.stats();
    if (s.pileTotal > peakPile) peakPile = s.pileTotal;
    if (s.actor !== null) saw = true;
    if (saw && s.actor === null && s.pileTotal === 0) { cleared = true; break; }
  }
  console.log("trigger test: peak=" + peakPile + " actor=" + saw + " cleared=" + cleared);
}
// ---- trigger timing with lowered threshold ----
{
  const r2 = newRenderer();
  let triggerFrame = -1, peak = 0;
  for (let i = 0; i < 20000; i++) {
    frame();
    const s = r2.stats();
    if (s.pileTotal > peak) peak = s.pileTotal;
    if (s.actor !== null && triggerFrame < 0) triggerFrame = i;
    if (triggerFrame >= 0 && s.actor === null && s.pileTotal === 0) { console.log("trigger at frame " + triggerFrame + " (~" + Math.round(triggerFrame*16/1000) + "s) peak=" + peak + " cleared=true"); break; }
  }
  if (triggerFrame < 0) console.log("never triggered in 20000 frames, peak=" + peak);
}
// ---- summer gust cycle test ----
{
  const r3 = newRenderer();
  r3.setConfig({ enabled: true, season: "summer", densityScale: 1, maxParticles: 180, scope: "full", overlayPolicy: "off", safeStrength: 0, fallSpeed: 1, swayAmount: 100, farPercent: 55, midPercent: 45, drawBudget: 240, traceGrowth: 1, degradeFps: 45, sampleInterval: 500, reducedMotion: "ignore", typingEffect: true, accumulation: true, pileSpeed: 1, clearAt: 1, actorSpeed: 1 });
  let sawGust = false, peakFF = 0, clearedFrame = -1;
  for (let i = 0; i < 25000; i++) {
    frame();
    const s = r3.stats();
    if (s.fireflies > peakFF) peakFF = s.fireflies;
    if (s.actor !== null) sawGust = true;
    if (sawGust && s.actor === null && s.fireflies === 0) { clearedFrame = i; break; }
  }
  console.log("summer gust: peakFF=" + peakFF + " sawGust=" + sawGust + " clearedAtFrame=" + clearedFrame + " (~" + Math.round(clearedFrame*16/1000) + "s)");
}
// ---- summer gust cycle test ----
{
  const r3 = newRenderer();
  r3.setConfig({ enabled: true, season: "summer", densityScale: 1, maxParticles: 180, scope: "full", overlayPolicy: "off", safeStrength: 0, fallSpeed: 1, swayAmount: 100, farPercent: 55, midPercent: 45, drawBudget: 240, traceGrowth: 1, degradeFps: 45, sampleInterval: 500, reducedMotion: "ignore", typingEffect: true, accumulation: true, pileSpeed: 1, clearAt: 1, actorSpeed: 1 });
  let sawGust = false, peakFF = 0, clearedFrame = -1;
  for (let i = 0; i < 25000; i++) {
    frame();
    const s = r3.stats();
    if (s.fireflies > peakFF) peakFF = s.fireflies;
    if (s.actor !== null) sawGust = true;
    if (sawGust && s.actor === null && s.fireflies === 0) { clearedFrame = i; break; }
  }
  console.log("summer gust: peakFF=" + peakFF + " sawGust=" + sawGust + " clearedAtFrame=" + clearedFrame + " (~" + Math.round(clearedFrame*16/1000) + "s)");
}
// ---- debug gust clearance ----
{
  const r4 = newRenderer();
  r4.setConfig({ enabled: true, season: "summer", densityScale: 1, maxParticles: 180, scope: "full", overlayPolicy: "off", safeStrength: 0, fallSpeed: 1, swayAmount: 100, farPercent: 55, midPercent: 45, drawBudget: 240, traceGrowth: 1, degradeFps: 45, sampleInterval: 500, reducedMotion: "ignore", typingEffect: true, accumulation: true, pileSpeed: 1, clearAt: 1, actorSpeed: 1 });
  let gustEnd = -1;
  for (let i = 0; i < 30000; i++) {
    frame();
    const s = r4.stats();
    if (s.actor !== null && gustEnd < 0) gustEnd = -2; // gust running
    if (gustEnd === -2 && s.actor === null) { gustEnd = i; console.log("gust started&ended by frame " + i + " fireflies=" + s.fireflies); }
    if (gustEnd > 0 && i % 500 === 0) console.log("frame " + i + " fireflies=" + s.fireflies);
    if (gustEnd > 0 && s.fireflies === 0) { console.log("CLEARED at frame " + i); break; }
  }
}