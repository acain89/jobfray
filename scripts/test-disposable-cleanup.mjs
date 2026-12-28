// Deliberate failure in a freshly owned cluster; no application URL or provider is accepted.
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {readFileSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
const run=spawnSync(process.execPath,["scripts/worker-onboarding-postgres.mjs","--fail-after-start"],{encoding:"utf8",timeout:180000});
assert.notEqual(run.status,0);assert.match(run.stderr,/INTENTIONAL_DISPOSABLE_FAILURE_AFTER_START/);
assert.match(run.stdout,/Disposable cluster stopped; owned temporary storage removed/);
const report=JSON.parse(readFileSync("artifacts/cleanup-failure-postgres/disposable-cleanup.json","utf8"));
assert.ok(resolve(report.root).startsWith(join(tmpdir(),"jf-worker-onboarding-disposable-")));
assert.equal(report.nonceVerified,true);assert.equal(report.clusterStopped,true);assert.equal(report.removed,true);assert.equal(existsSync(report.root),false);
console.log("PASS: intentional post-start failure stopped PostgreSQL and removed only its nonce-verified temporary cluster.");
