// SPDX-License-Identifier: AGPL-3.0-only
// Negative controls verify evidence binding, not vulnerability reproduction.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEPENDABOT_42_TRANSITION, loadDependabot42Transition } from "./dependabot-42-transition.mjs";
import { loadDependencyMaintenance } from "./dependency-security-maintenance.mjs";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const receipt = JSON.parse(fs.readFileSync(path.join(root, DEPENDABOT_42_TRANSITION)));
const actual = loadDependencyMaintenance(root);
for (const { path: relative, before, after } of receipt.files) {
  const result = actual.filesByPath.get(relative);
  assert.equal(result.maintenanceAfterSha256, before.sha256);
  assert.equal(result.maintenanceAfterGitBlob, before.gitBlob);
  assert.equal(result.afterSha256, after.sha256);
  assert.equal(result.afterGitBlob, after.gitBlob);
}
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "tancmark-dependabot-transition-"));
try {
  for (const relative of [DEPENDABOT_42_TRANSITION, ...receipt.files.map(file => file.path), ...receipt.checks.map(check => check.outputPath)]) {
    const target = path.join(temp, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(root, relative), target);
  }
  assert.equal(loadDependabot42Transition(temp).size, 2);
  const alter = (relative, transform, pattern) => {
    const target = path.join(temp, relative);
    const original = fs.readFileSync(target, "utf8");
    fs.writeFileSync(target, transform(original));
    assert.throws(() => loadDependabot42Transition(temp), pattern);
    fs.writeFileSync(target, original);
  };
  alter("pnpm-workspace.yaml", value => value + "\n", /unexpected_original_bytes/);
  alter("pnpm-lock.yaml", value => value.replace("minimatch@11.0.10", "minimatch@11.0.9"), /unexpected_patch_shape/);
  alter(receipt.audit.path, value => value + "\n", /strictly deep-equal|Expected values to be strictly equal/);
  alter(receipt.checks[2].outputPath, value => value + "\n", /strictly deep-equal|Expected values to be strictly equal/);
  alter(DEPENDABOT_42_TRANSITION, value => value.replace("11.0.10", "11.0.9"), /Expected values to be strictly deep-equal/);
  console.log("PASS: two-file transition, old receipt continuity and five rejected evidence changes.");
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
