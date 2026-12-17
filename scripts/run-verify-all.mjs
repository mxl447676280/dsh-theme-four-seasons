#!/usr/bin/env node
/** Run every headless verification script and summarise the result.

    Some scripts need a local DSH installation (verify-token-coverage reads the
    Host's theme client to compare token coverage); those are reported as
    SKIP rather than failing the run, so a contributor without a DSH profile can
    still see the rest of the suite pass. */
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const scriptsDir = join(root, "scripts");

/* A script is environment-dependent when it must read an installed Host
   package. Marked explicitly instead of pattern-matching error text. */
const NEEDS_HOST = new Set(["verify-token-coverage.cjs"]);

const files = readdirSync(scriptsDir)
  .filter(function (name) { return /^verify-.*\.cjs$/.test(name); })
  .sort();

let failed = 0;
let skipped = 0;
const results = [];

for (const name of files) {
  const run = spawnSync(process.execPath, [join(scriptsDir, name)], {
    cwd: root,
    encoding: "utf8",
    timeout: 120000
  });
  const ok = run.status === 0;
  if (ok) {
    results.push(["PASS", name, ""]);
    continue;
  }
  const output = (run.stdout || "") + (run.stderr || "");
  if (NEEDS_HOST.has(name) && /未找到 dsh-client-ui-theme/.test(output)) {
    skipped++;
    results.push(["SKIP", name, "需要本机 DSH 安装（可用 DSH_HOME 指定）"]);
    continue;
  }
  failed++;
  const firstError = output.split("\n").find(function (line) { return /Error|FAIL|存在问题/.test(line); }) || "";
  results.push(["FAIL", name, firstError.trim().slice(0, 100)]);
}

const width = Math.max.apply(null, results.map(function (r) { return r[1].length; }));
for (const [status, name, detail] of results) {
  console.log(status.padEnd(5) + " " + name.padEnd(width) + (detail ? "  " + detail : ""));
}
console.log("");
console.log(
  (files.length - failed - skipped) + " passed, " + failed + " failed, " + skipped + " skipped"
);
process.exit(failed === 0 ? 0 : 1);
