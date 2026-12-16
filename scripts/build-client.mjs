#!/usr/bin/env node
/** Inline the engine into the client template and emit lib/client.js. */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const template = readFileSync(join(root, "client.template.js"), "utf8");
const engine = readFileSync(join(root, "lib", "seasons-engine.js"), "utf8");
const skin = readFileSync(join(root, "lib", "seasons-skin.js"), "utf8");
const palette = readFileSync(join(root, "lib", "seasons-palette.js"), "utf8");
const fieldHelp = readFileSync(join(root, "lib", "field-help.js"), "utf8");
const settingsUi = readFileSync(join(root, "lib", "settings-ui.js"), "utf8");

let out = template.replace('import engine from "./seasons-engine.js";', engine);
if (out === template) throw new Error("engine import marker not found in client.template.js");

const skinMarker = 'import skin from "./seasons-skin.js";';
if (!out.includes(skinMarker)) throw new Error("skin import marker not found in client.template.js");
out = out.replace(skinMarker, skin + "\nvar skin = SKIN_EXPORT;");

/* Seasonal palette data, inlined the same way. */
const paletteMarker = 'import palette from "./seasons-palette.js";';
if (!out.includes(paletteMarker)) throw new Error("palette import marker not found in client.template.js");
out = out.replace(paletteMarker, palette);

/* Settings page: field copy first (it declares FIELD_HELP/ADVANCED_GROUPS that
   the UI module reads), then the UI module itself. */
const settingsMarker = 'import settingsUi from "./settings-ui.js";';
if (!out.includes(settingsMarker)) throw new Error("settings-ui import marker not found in client.template.js");
out = out.replace(settingsMarker, fieldHelp + "\n" + settingsUi);

/* ---------- guard: no use before declaration ----------

   The bundle is one flat scope built by string splicing, so `var` hoists the
   declaration but not the assignment: a table referenced above its definition
   reads as undefined and throws only at runtime, in whichever surface happens
   to touch it first. That already took the settings page down once. `node
   --check` cannot see it, so the build checks it here instead. */
function assertNoUseBeforeDeclaration(source) {
  /* Work on comment-free lines: prose in a block comment mentions identifiers by
     name and would otherwise be reported as a use. Line count is preserved so
     reported line numbers still point at the real file. */
  const lines = source.split("\n");
  let inBlock = false;
  const code = lines.map(function (line) {
    let out = "";
    let i = 0;
    while (i < line.length) {
      if (inBlock) {
        const end = line.indexOf("*/", i);
        if (end === -1) { i = line.length; break; }
        inBlock = false;
        i = end + 2;
        continue;
      }
      const start = line.indexOf("/*", i);
      if (start === -1) { out += line.slice(i); break; }
      out += line.slice(i, start);
      const end = line.indexOf("*/", start + 2);
      if (end === -1) { inBlock = true; i = line.length; break; }
      i = end + 2;
    }
    return out.replace(/\/\/.*$/, "");
  });

  /* Only `var`/`let`/`const` can be read before assignment. `function`
     declarations hoist completely, so using one above its definition is legal
     and is how these modules are already written. */
  const declared = new Map();
  const declRe = /^(?:var|let|const)\s+([A-Za-z_$][\w$]*)/;
  for (let i = 0; i < code.length; i++) {
    const m = declRe.exec(code[i]);
    if (m && !declared.has(m[1])) declared.set(m[1], i + 1);
  }

  /* Names that are safe to read before their own line: globals the Host
     provides, and the `var x = SKIN_EXPORT` aliases the splice adds itself. */
  /* Host globals, plus the alias the splice itself appends right after each
     inlined module (engine/skin/palette/SEASONS_EXPORT/SKIN_EXPORT). */
  const allowed = new Set(["React", "ReactDOM", "window", "document", "h", "engine", "skin", "palette",
    "SEASONS_EXPORT", "SKIN_EXPORT"]);
  /* A reference is only dangerous when it EXECUTES during module load. A name
     used inside a function body runs later, by which time every top-level
     assignment has happened, so it is fine — that is how `useConfigSnapshot`
     legitimately mentions EMPTY before EMPTY is assigned.

     So track whether each line sits inside a function body, by watching brace
     depth and remembering which opening brace began a function. */
  /* A reference is deferred if the code position that contains it sits inside a
     function body. Position is tracked per character, not per line, because a
     one-line arrow body (`var f = () => GLYPH.x;`) is still deferred while the
     line also contains a top-level assignment. */
  const deferredAt = new Array(source.length + 1).fill(false);
  const functionBody = [];

  /* The whole bundle sits inside `factory: function (require) { ... }`, so a naive
     brace walk marks EVERYTHING as deferred and the guard can never fire. The
     factory body IS the module top level, so its opening brace is not counted:
     the scan simply ignores the first `{` it meets and treats the rest as depth
     zero. Offsets stay absolute (they index into `source` directly), which keeps
     the deferred table and the reporting loop on the same scale. */
  const factoryMatch = /factory\s*:\s*function\s*\([^)]*\)\s*\{/.exec(source);
  const factoryOpen = factoryMatch ? factoryMatch.index + factoryMatch[0].length - 1 : -1;
  let pos = 0;
  let sawFactoryOpen = false;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    /* Strings are blanked (same length) so their braces cannot confuse the scan. */
    const text = raw.replace(/"(?:[^"\\]|\\.)*"/g, function (m) { return " ".repeat(m.length); })
                    .replace(/'(?:[^'\\]|\\.)*'/g, function (m) { return " ".repeat(m.length); });
    const startsFunction = /\bfunction\b/.test(text) || /=>/.test(text);
    /* An arrow with an expression body has no braces to key off, so everything
       after `=>` on that line counts as deferred too. */
    const arrowAt = text.indexOf("=>");
    let openedSinceFunction = 0;
    for (let c = 0; c < text.length; c++) {
      const at = pos + c;
      const inArrowBody = arrowAt !== -1 && c > arrowAt + 1;
      deferredAt[at] = functionBody.some(Boolean) || inArrowBody;
      const ch = text[c];
      if (ch === "{") {
        if (!sawFactoryOpen && at === factoryOpen) {
          sawFactoryOpen = true;
          continue;
        }
        const isFn = startsFunction && openedSinceFunction === 0;
        functionBody.push(isFn);
        openedSinceFunction++;
      } else if (ch === "}") {
        functionBody.pop();
      }
    }
    pos += raw.length + 1;
  }
  const deferred = deferredAt;

  /* Absolute offset of each line, so a match position can be looked up in the
     deferred table without re-deriving where the scan started. */
  const lineOffset = [];
  let running = 0;
  for (let i = 0; i < lines.length; i++) { lineOffset.push(running); running += lines[i].length + 1; }

  const problems = [];
  for (const [name, declLine] of declared) {
    if (allowed.has(name)) continue;
    const useRe = new RegExp("\\b" + name.replace(/\$/g, "\\$") + "\\b");
    for (let i = 0; i < declLine - 1; i++) {
      const text = code[i];
      if (!text.includes(name)) continue;
      const m = useRe.exec(text);
      if (!m) continue;
      if (deferred[lineOffset[i] + m.index]) continue;
      problems.push(name + " used on line " + (i + 1) + " but declared on line " + declLine);
      break;
    }
  }
  if (problems.length) {
    throw new Error("bundle would read before assignment:\n  " + problems.slice(0, 20).join("\n  "));
  }
}

assertNoUseBeforeDeclaration(out);

mkdirSync(join(root, "lib"), { recursive: true });
writeFileSync(join(root, "lib", "client.js"), out, "utf8");
console.log("built lib/client.js (" + out.length + " bytes)");
