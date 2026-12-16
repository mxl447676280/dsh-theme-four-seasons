const fs = require("node:fs");
const vm = require("node:vm");
const code = fs.readFileSync(process.argv[2], "utf8");
const sandbox = {
  window: { innerWidth: 1600, innerHeight: 900, devicePixelRatio: 1, matchMedia: () => ({ matches: false, addEventListener(){}, removeEventListener(){} }), addEventListener(){}, removeEventListener(){} },
  document: {
    body: { children: [], hasAttribute: () => false },
    createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctxStub() }),
    querySelector: () => null,
    documentElement: { hasAttribute: () => false },
    addEventListener(){}, removeEventListener(){}
  },
  getComputedStyle: () => ({ display: "block", visibility: "visible", position: "static", zIndex: "0" }),
  requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
  Math, Date, JSON, console, isFinite, parseInt, parseFloat, Number, String, Object, Array, Set, Map,
  performance: { now: () => Date.now() }
};
function ctxStub() {
  const noop = () => {};
  return new Proxy({ canvas: {}, createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }), setTransform: noop, drawImage: noop, save: noop, restore: noop, beginPath: noop, moveTo: noop, lineTo: noop, closePath: noop, fill: noop, stroke: noop, arc: noop, ellipse: noop, translate: noop, rotate: noop, scale: noop, clearRect: noop, fillRect: noop, measureText: () => ({ width: 0 }) }, { get(t, k) { return k in t ? t[k] : noop; }, set(t, k, v) { t[k] = v; return true; } });
}
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(code, sandbox, { filename: "engine.js" });
const engine = sandbox.engine || (sandbox.SEASONS_EXPORT);
if (!engine) { console.log("no engine export"); process.exit(1); }

const canvas = { width: 0, height: 0, style: {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1600, height: 900 }), getContext: () => ctxStub() };
const cfg = { season: "winter", densityScale: 1, maxParticles: 120, scope: "full", overlayPolicy: "off", safeStrength: 0 };
const r = engine.createRenderer({ canvas, getConfig: () => cfg, getTextTarget: () => null });
r.resize();
r.start();

// Drive the tick manually: grab internal state by stepping via a fake RAF is hard,
// so instead sample the pool through stats() plus a probe of canvas draws is not exposed.
// Fallback: report what stats says after a synthetic frame.
console.log("stats:", JSON.stringify(r.stats()));