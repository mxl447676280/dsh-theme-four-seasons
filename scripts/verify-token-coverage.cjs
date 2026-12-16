/* Verify that every semantic colour token in the installed DSH theme is either
   covered by the seasonal palette, derived by the Host from a covered token,
   or explicitly classified as an intentional non-seasonal exception. */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");

/* Colours whose meaning must not change with the season. */
const INTENTIONAL = [
  /* masks and inverted overlay borders */
  "--dsw-alias-bg-mask-1", "--dsw-alias-bg-mask-2", "--dsw-alias-bg-mask-3",
  "--dsw-alias-bg-mask-photo", "--dsw-alias-bg-mask-drop",
  "--dsw-alias-border-inverted", "--dsw-alias-border-inverted2",

  /* document preview keeps the document's own neutral colours */
  "--dsw-alias-bg-document-preview", "--dsw-alias-bg-document-selection",
  "--dsw-alias-label-document-preview",

  /* brand-blue labels and the Deep diving status animation */
  "--dsw-alias-brand-primary-invert", "--dsw-alias-brand-text",
  "--dsw-alias-brand-primary-new-colorprimary-new-color",
  "--dsw-alias-label-primary-bluish",
  "--dsw-alias-label-deep-diving", "--dsw-alias-label-deep-diving-shimmer",

  /* semantic states and diff colours */
  "--dsw-alias-interactive-bg-hover-danger",
  "--dsw-alias-state-error-secondary", "--dsw-alias-state-idle-primary",
  "--dsw-alias-state-success-secondary", "--dsw-alias-state-warn-label",
  "--dsw-alias-state-warn-secondary",
  "--dsw-alias-code-diff-added", "--dsw-alias-code-diff-deleted",
  "--dsw-alias-file-diff-added-bg", "--dsw-alias-file-diff-added-gutter",
  "--dsw-alias-file-diff-added-marker", "--dsw-alias-file-diff-deleted-bg",
  "--dsw-alias-file-diff-deleted-gutter", "--dsw-alias-file-diff-deleted-marker",

  /* white label on the always-dark toast background */
  "--dsw-alias-toast-label"
];

/* The Host itself defines these from aliases that the seasonal layer overrides. */
const HOST_DERIVED = [
  "--dsw-alias-tooltip-key-bg",
  "--dsw-alias-turn-trigger-bg",
  "--dsw-alias-turn-trigger-bg-hover"
];

/* The palette also carries three legacy aliases that the current Host no longer
   defines. They are kept for third-party consumers and must not hide a gap. */
const LEGACY_EXTRA = [
  "--dsw-alias-border-selected",
  "--dsw-alias-label-on-color",
  "--dsw-alias-state-error-tertiary"
];

function locateThemeClient() {
  const dshHome = process.env.DSH_HOME || path.join(os.homedir(), ".dsh");
  const candidates = [
    path.join(dshHome, "profiles", "node_modules", "@deepseek-ai", "dsh-client-ui-theme", "lib", "client.js"),
    path.join(dshHome, "profiles", "desktop", "node_modules", "@deepseek-ai", "dsh-client-ui-theme", "lib", "client.js"),
    path.join(dshHome, "profiles", "web", "node_modules", "@deepseek-ai", "dsh-client-ui-theme", "lib", "client.js")
  ];
  const found = candidates.find(function (candidate) { return fs.existsSync(candidate); });
  if (!found) throw new Error("未找到 dsh-client-ui-theme；可用 DSH_HOME 指向 DSH 数据目录");
  return found;
}

function hostColorTokens(clientSource) {
  const match = /var design_platform_css_default = ("(?:[^"\\]|\\.)*");/.exec(clientSource);
  if (!match) throw new Error("宿主主题包里没有 design-platform 样式");
  const css = JSON.parse(match[1]);
  const blocks = css.split("}").map(function (part) {
    const open = part.indexOf("{");
    if (open === -1) return null;
    const declarations = {};
    part.slice(open + 1).split(";").filter(Boolean).forEach(function (item) {
      const colon = item.indexOf(":");
      if (colon > 0) declarations[item.slice(0, colon).trim()] = item.slice(colon + 1).trim();
    });
    return { selector: part.slice(0, open).trim(), declarations: declarations };
  }).filter(Boolean);
  const light = blocks.find(function (block) {
    return block.selector === "body" && block.declarations["--dsw-alias-bg-base"] !== undefined;
  });
  const dark = blocks.find(function (block) {
    return block.selector === "body[data-ds-dark-theme]" && block.declarations["--dsw-alias-bg-base"] !== undefined;
  });
  if (!light || !dark) throw new Error("未找到宿主的浅色/深色 alias 块");
  const names = Object.keys(light.declarations).filter(function (name) { return name.startsWith("--dsw-"); });
  const darkNames = Object.keys(dark.declarations).filter(function (name) { return name.startsWith("--dsw-"); });
  return { names: names, darkNames: darkNames };
}

const paletteSource = fs.readFileSync(path.join(ROOT, "lib", "seasons-palette.js"), "utf8");
const holder = {};
vm.createContext(holder);
vm.runInContext(paletteSource + "\nthis.T = SEASONAL_TOKENS;", holder);
const palette = holder.T;
const seasons = ["spring", "summer", "autumn", "winter"];
const modes = ["light", "dark"];
const paletteNames = Object.keys(palette.spring.light).sort();
const paletteSet = new Set(paletteNames);
const host = hostColorTokens(fs.readFileSync(locateThemeClient(), "utf8"));
const hostSet = new Set(host.names);
const missing = host.names.filter(function (name) { return !paletteSet.has(name); }).sort();
const extra = paletteNames.filter(function (name) { return !hostSet.has(name); }).sort();
const missingSet = new Set(missing);
const intentional = INTENTIONAL.filter(function (name) { return missingSet.has(name); }).sort();
const derived = HOST_DERIVED.filter(function (name) { return missingSet.has(name); }).sort();
let ok = true;

for (const season of seasons) {
  for (const mode of modes) {
    const keys = Object.keys(palette[season][mode]).sort();
    const same = keys.length === paletteNames.length && keys.every(function (key, index) { return key === paletteNames[index]; });
    if (!same) { ok = false; console.log("FAIL 键集不一致:", season, mode); }
    for (const name of paletteNames) {
      const value = palette[season][mode][name];
      if (typeof value !== "string" || !value.trim()) { ok = false; console.log("FAIL 空值:", season, mode, name); }
      if (/color-mix\([^)]*var\(--dsw-alias-(?:bg-base|specific-sidebar-fill)/.test(value)) {
        ok = false;
        console.log("FAIL 画布模式下混合了渐变表面:", season, mode, name);
      }
      const refs = [...value.matchAll(/var\((--[a-z0-9-]+)/g)].map(function (m) { return m[1]; });
      for (const ref of refs) {
        if (ref === name) { ok = false; console.log("FAIL 自引用:", season, mode, name); }
        if (!paletteSet.has(ref)) { ok = false; console.log("FAIL 引用了未覆盖变量:", season, mode, name, "->", ref); }
      }
    }
  }
}

if (host.names.length !== host.darkNames.length
  || host.names.some(function (name) { return !host.darkNames.includes(name); })) {
  ok = false;
  console.log("FAIL 宿主浅色/深色 alias 键集不一致");
}
for (const name of missing) {
  if (!intentional.includes(name) && !derived.includes(name)) {
    ok = false;
    console.log("FAIL 未分类的宿主 token:", name);
  }
}
for (const name of intentional) {
  if (paletteSet.has(name)) { ok = false; console.log("FAIL 已覆盖但被列为保留:", name); }
}
for (const name of extra) {
  if (!LEGACY_EXTRA.includes(name)) console.log("提示 额外的非宿主 token:", name);
}
for (const name of LEGACY_EXTRA) {
  if (!paletteSet.has(name)) { ok = false; console.log("FAIL 旧 token 不在色板:", name); }
}

console.log("宿主语义 alias:", host.names.length, "（浅/深成对）");
console.log("四季色板:", paletteNames.length, "token × 4 季 × light/dark");
console.log("直接覆盖宿主:", host.names.length - missing.length, "/", host.names.length);
console.log("宿主自动派生:", derived.length, derived.join(", "));
console.log("有意保留:", intentional.length);
console.log("兼容旧 token:", extra.length, extra.join(", "));
console.log(ok ? "\n通过：宿主 token 全部有归属，四季与深浅键集完整。" : "\n存在问题");
process.exit(ok ? 0 : 1);
