/* Verify that every official COLOUR token in the installed DSH theme is either
   covered by the seasonal palette or derived by the Host from a covered token.
   Text-colour tokens are the only intentional exception: their exact values are
   tuned for legibility against many surfaces. */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");

/* Text colours. Everything else that carries a colour must follow the season.
   The five JSON-tree syntax value colours are text; its hover fill and icon are
   not and therefore stay in the seasonal palette. `toast-action` is the action
   link text on a toast and `guide-hero` is the onboarding headline glyph. */
const TEXT_COLOURS = [
  "--dsw-alias-brand-text",
  "--dsw-alias-hovercard-label-primary",
  "--dsw-alias-hovercard-label-secondary",
  "--dsw-alias-hovercard-label-tertiary",
  "--dsw-alias-json-tree-keyword",
  "--dsw-alias-json-tree-number",
  "--dsw-alias-json-tree-property",
  "--dsw-alias-json-tree-punctuation",
  "--dsw-alias-json-tree-string",
  "--dsw-alias-label-deep-diving",
  "--dsw-alias-label-deep-diving-shimmer",
  "--dsw-alias-label-document-preview",
  "--dsw-alias-label-primary-bluish",
  "--dsw-alias-state-warn-label",
  "--dsw-alias-toast-action",
  "--dsw-alias-toast-label",
  "--dsw-alias-tooltip-label",
  "--dsw-specific-guide-hero"
];

/* The Host itself defines these from aliases that the seasonal layer overrides
   (they therefore follow the season without a duplicate palette entry). */
const HOST_DERIVED = [
  "--dsw-alias-appearance-selected-fill",
  "--dsw-alias-tooltip-key-bg",
  "--dsw-alias-turn-trigger-bg",
  "--dsw-alias-turn-trigger-bg-hover",
  "--dsw-alias-settings-card-fill",
  "--dsw-alias-settings-card-stroke"
];

/* Colour tokens defined outside design-platform.css: onboarding, the two
   thinking gradients, and the settings-card material aliases from base.css. */
const EXTRA_COLOR_TOKENS = [
  "--dsw-alias-onboarding-accent",
  "--dsw-alias-onboarding-card-fill",
  "--dsw-alias-onboarding-secondary-fill",
  "--dsw-alias-onboarding-checkbox-border",
  "--dsw-gradient-onboarding-violet-stops",
  "--dsw-gradient-onboarding-blue-stops",
  "--dsw-gradient-onboarding-cyan-stops",
  "--dsw-linear-gradient-think",
  "--dsw-linear-think-select",
  "--dsw-alias-settings-card-fill",
  "--dsw-alias-settings-card-stroke"
];

/* Two aliases the palette still carries although this Host build no longer
   defines them. They are kept for third-party consumers and must not hide a
   gap. */
const LEGACY_EXTRA = [
  "--dsw-alias-state-error-tertiary",
  "--dsw-specific-sidebar-nav-item-hover"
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

function designPlatformCss(clientSource) {
  /* Current bundle shape: the theme package's stylesheet is an inline template
     in its module meta:
       "src/styles/design-platform.css":{text:context=>`...`}
     Older bundles exposed it as: var design_platform_css_default = "..."; */
  const current = /"src\/styles\/design-platform\.css":\{text:context=>`([\s\S]*?)`\}/.exec(clientSource);
  if (current) return current[1];
  const legacy = /var design_platform_css_default = ("(?:[^"\\]|\\.)*");/.exec(clientSource);
  if (legacy) return JSON.parse(legacy[1]);
  throw new Error("宿主主题包里没有 design-platform 样式");
}

function hostColorTokens(clientSource) {
  const css = designPlatformCss(clientSource);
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

  function namesOf(block) {
    return Object.keys(block.declarations).filter(function (name) {
      /* --dsw-static-* are the raw design ramp, not skin tokens. */
      return name.startsWith("--dsw-") && !name.startsWith("--dsw-static-");
    });
  }
  const lightNames = namesOf(light);
  const darkNames = namesOf(dark);
  const darwin = new Set();
  blocks.forEach(function (block) {
    if (block.selector.indexOf("darwin") === -1) return;
    namesOf(block).forEach(function (name) { darwin.add(name); });
  });

  const all = new Set(lightNames);
  darkNames.forEach(function (name) { all.add(name); });
  darwin.forEach(function (name) { all.add(name); });
  EXTRA_COLOR_TOKENS.forEach(function (name) { all.add(name); });

  return {
    names: Array.from(all).sort(),
    lightNames: lightNames.slice().sort(),
    darkNames: darkNames.slice().sort(),
    darwinNames: Array.from(darwin).sort()
  };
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
const text = TEXT_COLOURS.filter(function (name) { return missingSet.has(name); }).sort();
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

if (host.lightNames.length !== host.darkNames.length
  || host.lightNames.some(function (name) { return !host.darkNames.includes(name); })) {
  ok = false;
  console.log("FAIL 宿主浅色/深色 alias 键集不一致");
}
for (const name of missing) {
  if (!text.includes(name) && !derived.includes(name)) {
    ok = false;
    console.log("FAIL 未覆盖的非文字 colour token:", name);
  }
}
for (const name of text) {
  if (paletteSet.has(name)) { ok = false; console.log("FAIL 已覆盖但被列为文字保留:", name); }
}
for (const name of TEXT_COLOURS) {
  if (paletteSet.has(name)) { ok = false; console.log("FAIL 色板不应覆盖文字 token:", name); }
}
for (const name of derived) {
  if (paletteSet.has(name)) { ok = false; console.log("FAIL 已覆盖但被列为自动派生:", name); }
}
for (const name of extra) {
  if (!LEGACY_EXTRA.includes(name)) console.log("提示 额外的非宿主 token:", name);
}
for (const name of LEGACY_EXTRA) {
  if (!paletteSet.has(name)) { ok = false; console.log("FAIL 旧 token 不在色板:", name); }
}

const darwinOnly = host.darwinNames.filter(function (name) { return !host.lightNames.includes(name); });
console.log("官方语义色 token:", host.names.length, "（通用浅/深", host.lightNames.length, "+ darwin 专属", darwinOnly.length, "+ 其他样式表", EXTRA_COLOR_TOKENS.length, "）");
console.log("四季色板:", paletteNames.length, "token × 4 季 × light/dark");
console.log("直接覆盖:", host.names.length - missing.length, "/", host.names.length);
console.log("文字类保留:", text.length, text.join(", "));
console.log("宿主自动派生:", derived.length, derived.join(", "));
console.log("色板中不在本版本 host 集合的兼容项:", extra.length, extra.join(", "));
console.log(ok ? "\n通过：官方非文字颜色 token 全部有季节归属，四季与深浅键集完整。" : "\n存在问题");
process.exit(ok ? 0 : 1);
