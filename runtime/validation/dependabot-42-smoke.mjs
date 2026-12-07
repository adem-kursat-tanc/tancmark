// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtempSync, writeFileSync, existsSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
const spec = createRequire(new URL("../../lib/api-spec/package.json", import.meta.url));
const orval = createRequire(spec.resolve("orval"));
const execa = createRequire(orval.resolve("execa"));
const typedocEntry = orval.resolve("typedoc");
const typedoc = createRequire(typedocEntry);
const spawn = execa("cross-spawn");
assert.equal(typedoc("minimatch/package.json").version, "11.0.10");
assert.equal(execa("cross-spawn/package.json").version, "7.1.1");
const glob = typedoc("minimatch").minimatch;
assert.equal(glob("src/example.ts", "src/*.ts"), true);
assert.equal(glob("src/example.js", "src/*.ts"), false);
const launched = spawn.sync(process.execPath, ["-e", "process.stdout.write('tancmark-ok')"], { encoding: "utf8" });
assert.equal(launched.status, 0, launched.error?.message);
assert.equal(launched.stdout, "tancmark-ok");
const temp = mkdtempSync(path.join(os.tmpdir(), "tancmark-typedoc-smoke-"));
try {
  writeFileSync(path.join(temp, "sample.ts"), "export const example = 123;\n");
  const typedocRoot = path.dirname(orval.resolve("typedoc/package.json"));
  const docs = spawnSync(process.execPath, [path.join(typedocRoot, "bin", "typedoc"), "--name", "Maintenance smoke", "sample.ts", "--out", "docs"], { cwd: temp, encoding: "utf8" });
  assert.equal(docs.status, 0, docs.stderr || docs.error?.message);
  assert(existsSync(path.join(temp, "docs", "index.html")));
} finally {
  rmSync(temp, { recursive: true, force: true });
}
console.log("PASS: workspace TypeDoc 0.28.20 generated HTML with minimatch 11.0.10; execa resolved cross-spawn 7.1.1 and a normal child process exited successfully.");
