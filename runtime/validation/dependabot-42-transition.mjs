// SPDX-License-Identifier: AGPL-3.0-only
// A narrow post-November dependency transition. Do not rewrite the November receipt.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const DEPENDABOT_42_TRANSITION = "reports/DEPENDABOT_42_DEPENDENCY_TRANSITION_20261207.json";
const auditPath = "reports/security-maintenance-20261207/PNPM_AUDIT.json";
const scope = "MINIMATCH_AND_CROSS_SPAWN_PATCHES_ONLY";
const baseCommit = "6ac8eb85f7f18c69b364bf330e5776e8012f06fb";
const paths = ["pnpm-workspace.yaml", "pnpm-lock.yaml"];
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const blob = bytes => createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
const hashes = bytes => ({ sha256: sha(bytes), gitBlob: blob(bytes) });
const exact = (input, from, to, count = 1) => {
  const parts = input.split(from);
  assert.equal(parts.length, count + 1, "dependabot_42_unexpected_patch_shape");
  return parts.join(to);
};
const restore = (relative, current) => {
  let source = current.toString("utf8");
  source = exact(source, "  cross-spawn: 7.1.1\n  fast-copy:", "  fast-copy:");
  source = exact(source, "minimatch: 11.0.10\n", "minimatch: 11.0.1\n", relative === paths[0] ? 1 : 2);
  if (relative === paths[1]) {
    source = exact(source, "cross-spawn@7.1.1:", "cross-spawn@7.0.6:", 2);
    source = exact(source, "      cross-spawn: 7.1.1\n", "      cross-spawn: 7.0.6\n");
    source = exact(source, "minimatch@11.0.10:", "minimatch@11.0.1:", 2);
    source = exact(source, "sha512-5C1f5EJPk6MZcJQRmWrfv8T5Vo+9H/OIZTOJdrTAZlmQDeMdmZxMQD6IHJMkvmF253SajbDvJ8UHJy3xjj9tyA==", "sha512-uV2QOWP2nWzsy2aMp8aRibhi9dlzF5Hgh5SHaB9OiTGEyDTiJJyx0uy51QXdyWbtAHNua4XJzUKca3OzKUd3vA==");
    source = exact(source, "sha512-L3/cjhQ5E6lft0VCp/2mO3Ic74RnutKy3rz7iGwp/6w1hKcO262g2rbfacFyw6eBig5OdI0nu5PpuA0/WQs9Tw==}\n    engines: {node: 20 || >=22}", "sha512-t+Vn6DX4wPCxS23y03C0uhF7S1jpi1GfqPrnlEipCJaA2ykiNbMkVlDutZtmvLfRcUN6R8AYVlzTsQrT4RZoLQ==}\n    engines: {node: 18 || 20 || >=22}");
  }
  return Buffer.from(source);
};

export function loadDependabot42Transition(root) {
  const read = relative => fs.readFileSync(path.join(root, relative));
  const receipt = JSON.parse(read(DEPENDABOT_42_TRANSITION));
  assert.equal(receipt.schemaVersion, "tancmark-dependabot-42-dependency-transition-v1");
  assert.equal(receipt.scope, scope);
  assert.equal(receipt.baseCommit, baseCommit);
  assert.deepEqual(receipt.versions, { minimatch: "11.0.10", "cross-spawn": "7.1.1" });
  assert.deepEqual(receipt.files.map(file => file.path), paths);
  assert.equal(receipt.audit.path, auditPath);
  const auditBytes = read(auditPath);
  assert.equal(receipt.audit.sha256, sha(auditBytes));
  const audit = JSON.parse(auditBytes);
  for (const severity of ["info", "low", "moderate", "high", "critical"]) {
    assert.equal(audit.metadata?.vulnerabilities?.[severity], 0, `dependabot_42_audit_nonzero:${severity}`);
  }
  assert.deepEqual(Object.keys(audit.advisories), []);
  assert.deepEqual(audit.muted, []);
  assert(audit.metadata.totalDependencies > 0);
  const expectedChecks = ["pnpm install --frozen-lockfile", "pnpm audit --json", "node runtime/validation/dependabot-42-smoke.mjs"];
  assert.deepEqual(receipt.checks.map(check => check.command), expectedChecks);
  for (const [index, check] of receipt.checks.entries()) {
    assert.equal(check.exitCode, 0, `dependabot_42_check_failed:${check.command}`);
    assert.equal(check.outputPath, index === 1 ? auditPath : `reports/security-maintenance-20261207/${index === 0 ? "FROZEN_INSTALL" : "CONSUMER_SMOKE"}.txt`);
    assert.equal(check.outputSha256, sha(read(check.outputPath)));
  }
  return new Map(receipt.files.map(file => {
    const current = read(file.path);
    const before = restore(file.path, current);
    assert.deepEqual(hashes(before), file.before, `dependabot_42_unexpected_original_bytes:${file.path}`);
    assert.deepEqual(hashes(current), file.after, `dependabot_42_unexpected_current_bytes:${file.path}`);
    return [file.path, { before, after: file.after }];
  }));
}
