import test from "node:test";
import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import { newPasswordError, NEW_PASSWORD_PATTERN } from "../lib/domain/password";
import { passwordHash, verifyPassword, register, login, recover, consumeAccountToken } from "../lib/core/security";
import { MemoryRepository } from "../lib/core/repository";
const now = new Date("2026-11-27T12:00:00Z");

test("new password policy allows eight characters, capitals, numbers and optional special characters", async () => {
    for (const value of ["Abcdefg1", "A123456!", "UPPER123", " A1valid " ]) {
        assert.equal(newPasswordError(value), null);
        assert.equal(new RegExp("^(?:" + NEW_PASSWORD_PATTERN + ")$").test(value), true);
        assert.equal(await verifyPassword(value, await passwordHash(value)), true);
    }
});
test("new password policy rejects missing capital, missing number, short and oversized inputs", async () => {
    for (const value of ["1234567!", "abcdefgh1!", "ABCDEFGH!", "Abcdef1", "A1".repeat(65), null]) {
        assert.ok(newPasswordError(value));
        await assert.rejects(passwordHash(value));
    }
});
test("registration and recovery enforce the same rule while preserving token security", async () => {
    const repo = new MemoryRepository(), email = "password-policy@example.test";
    await assert.rejects(register(repo, { email, password: "1234567!" }, now));
    await register(repo, { email, password: "Abcdefg1" }, now);
    const verify = await repo.transaction([], async tx => (await tx.find("outbox", { kind: "VERIFY_EMAIL" }))[0]!.body);
    await consumeAccountToken(repo, verify, "VERIFY_EMAIL", null, now);
    await recover(repo, email, now);
    const reset = await repo.transaction([], async tx => (await tx.find("outbox", { kind: "RESET_PASSWORD" }))[0]!.body);
    await assert.rejects(consumeAccountToken(repo, reset, "RESET_PASSWORD", "alllowercase1", now));
    await consumeAccountToken(repo, reset, "RESET_PASSWORD", "Changed2", now);
    await assert.rejects(login(repo, email, "Abcdefg1", now));
    assert.ok((await login(repo, email, "Changed2", now)).token);
    await assert.rejects(consumeAccountToken(repo, reset, "RESET_PASSWORD", "Changed3", now));
});
test("existing passwords are accepted at sign-in without retroactive composition checks", async () => {
    const repo = new MemoryRepository(), password = "legacy lower case password", salt = "legacy-synthetic-salt";
    await repo.transaction([], tx => tx.put("accounts", { id: "legacy-owner", email: "legacy-policy@example.test", createdAt: now.toISOString(), verifiedAt: now.toISOString(), passwordHash: `scrypt-32768:${salt}:${scryptSync(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString("hex")}` }));
    assert.ok((await login(repo, "legacy-policy@example.test", password, now)).token);
});
