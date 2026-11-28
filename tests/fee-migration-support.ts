// Invoked only by the fresh-cluster acceptance controller; not an application entry point.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";
import { PrismaRepository } from "../lib/core/prisma-repository";
import { BookingService } from "../lib/core/booking";
import { saveOffering } from "../lib/core/business";
import { uploadImage } from "../lib/core/media";
import { fixture, input, now } from "./provider-fixtures";
import { historicalFeeRepository, historicalQuoteCheckout } from "./historical-fee-fixtures";
import { LEGACY_FEE_POLICY, BOOKING_FEE_POLICY } from "../lib/domain/fee-policy";

async function main() {
    const settings = JSON.parse(process.env.JF_DISPOSABLE_FIXTURE ?? "null") as { url: string; nonce: string; app: string; port: number; hashes: string } | null;
    assert.ok(settings && /^[a-f0-9-]{36}$/.test(settings.nonce));
    const url = new URL(settings.url); assert.equal(url.hostname, "127.0.0.1"); assert.equal(Number(url.port), settings.port); assert.equal(url.pathname, "/jf_catalog"); assert.equal(url.username, settings.app);
    const client = new PrismaClient({ datasources: { db: { url: settings.url } }, log: [] });
    try {
        const identity = await client.$queryRawUnsafe<Array<{ nonce: string; role: string; privileged: boolean; port: number }>>("SELECT f.nonce,current_user AS role,r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolbypassrls AS privileged,inet_server_port() AS port FROM isolation.fixture_identity f JOIN pg_roles r ON r.rolname=current_user");
        assert.deepEqual(identity, [{ nonce: settings.nonce, role: settings.app, privileged: false, port: settings.port }]);
        const repo = new PrismaRepository(client);
        const financial = async () => {
            const result: Record<string, { count: number; sha256: string }> = {};
            for (const table of ["requests", "allocations", "snapshots", "events", "audits", "refunds"] as const) {
                const rows = await repo.transaction([], tx => tx.find(table, {}));
                result[table] = { count: rows.length, sha256: createHash("sha256").update(JSON.stringify(rows)).digest("hex") };
            }
            return result;
        };
        if (process.argv[2] === "seed") {
            const f = await fixture(20, repo), historical = historicalFeeRepository(repo), service = new BookingService(historical, f.geo, f.payments, "synthetic-confirmation-signing-key-123456789");
            for (const subtotal of [0, 3001, 7501, 15100]) {
                await saveOffering(repo, f.owner.token, f.business.id, f.offering.id, { name: f.offering.name, description: f.offering.description, photos: [], active: true, resourceId: f.resource.id, configurations: f.offering.configurations.map(c => c.mode === "SERVICE" ? { ...c, price: { kind: "FIXED", cents: subtotal } } : c) }, now);
                await service.checkout(input(f), f.capability, "old-" + subtotal, now, "synthetic-browser-capability-binding");
                const r = await service.checkout(input(f), f.capability, "old-" + subtotal, now, "synthetic-browser-capability-binding"), intent = await service.intent(r.requestId, r.confirmationToken, now), event = f.payments.event(intent);
                await service.paymentEvent(event.payload, event.signature, now);
            }
            const image = await uploadImage(repo, { businessId: f.business.id, kind: "QUOTE", capability: f.capability, browser: "synthetic-browser-capability-binding", contentType: "image/png", bytes: await sharp({ create: { width: 8, height: 8, channels: 3, background: "white" } }).png().toBuffer() }, now);
            const quote = await historicalQuoteCheckout(f, { ...input(f, "QUOTE"), photos: [image.id] }, f.capability, "old-quote", now, "synthetic-browser-capability-binding"), event = f.payments.event(quote.historicalIntent);
            await service.paymentEvent(event.payload, event.signature, now);
            writeFileSync(settings.hashes, JSON.stringify(await financial(), null, 2));
            console.log(JSON.stringify({ seededHistoricalFees: [200, 300, 400, 500], historicalQuote: true, financialRows: await financial() }));
            return;
        }
        assert.equal(process.argv[2], "verify");
        const before = JSON.parse(readFileSync(settings.hashes, "utf8")); assert.deepEqual(await financial(), before);
        const snapshots = await repo.transaction([], tx => tx.find("snapshots", {})), requests = await repo.transaction([], tx => tx.find("requests", {}));
        const original = snapshots.find(s => s.mode === "SERVICE")!, parent = requests.find(r => r.id === original.requestId)!;
        let accepted = 0, rejected = 0;
        async function probe(policy: string, requestMode: string, snapshotMode: string | null, amount: number, subtotal: number | null, valid: boolean) {
            const id = randomUUID(), r = { ...parent, id, mode: requestMode, idempotencyKey: id, reference: id, confirmationHash: id, ...(requestMode === "QUOTE" ? { start: null, end: null } : {}) };
            const s = { ...original, id: randomUUID(), requestId: id, mode: snapshotMode, platformFeeCents: amount, underlyingSubtotalCents: subtotal, pricingPolicyVersion: policy, priceKind: subtotal === null ? "UNKNOWN" : "KNOWN", unitAmountCents: subtotal };
            try {
                await client.$transaction(async sql => {
                    await sql.$executeRawUnsafe('INSERT INTO "JfRequest" (id,"businessId","offeringId",mode,status,"idempotencyKey","payloadHash",document) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb)', r.id, r.businessId, r.offeringId, r.mode, r.status, r.idempotencyKey, r.payloadHash, JSON.stringify(r));
                    await sql.$executeRawUnsafe('INSERT INTO "JfCheckoutSnapshot" (id,"businessId","requestId","platformFeeCents","underlyingSubtotalCents","pricingPolicyVersion",document) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)', s.id, s.businessId, s.requestId, amount, subtotal, policy, JSON.stringify(s));
                    throw Error("PROBE_ROLLBACK");
                });
            } catch (error) {
                if (valid) { assert.ok(error instanceof Error && error.message === "PROBE_ROLLBACK", String(error)); accepted++; }
                else { const e = error as { meta?: { code?: string }; message?: string }; assert.equal(e.meta?.code, "23514", e.message); assert.match(e.message ?? "", /fee_policy_versioned_check|matching scheduled request/); rejected++; }
            }
        }
        for (const [subtotal, amount] of [[0, 200], [3001, 300], [7501, 400], [15100, 500]] as const) await probe(LEGACY_FEE_POLICY, "SERVICE", "SERVICE", amount, subtotal, true);
        await probe(LEGACY_FEE_POLICY, "QUOTE", "QUOTE", 300, null, true);
        for (const mode of ["SERVICE", "RENTAL", "RESERVATION"]) for (const subtotal of [null, 0, 15100]) await probe(BOOKING_FEE_POLICY, mode, mode, 300, subtotal, true);
        for (const amount of [0, 200, 301, 400, 500]) await probe(BOOKING_FEE_POLICY, "SERVICE", "SERVICE", amount, 0, false);
        await probe(LEGACY_FEE_POLICY, "SERVICE", "SERVICE", 300, 0, false);
        await probe(BOOKING_FEE_POLICY, "QUOTE", "QUOTE", 300, null, false);
        await probe(BOOKING_FEE_POLICY, "QUOTE", "SERVICE", 300, null, false);
        await probe(BOOKING_FEE_POLICY, "SERVICE", null, 300, null, false);
        await probe("unrecognized-policy", "SERVICE", "SERVICE", 300, 0, false);
        for (const table of ["JfCheckoutSnapshot", "JfPaymentEvent", "JfAudit"]) await assert.rejects(client.$executeRawUnsafe(`UPDATE "${table}" SET document=document`));
        assert.deepEqual(await financial(), before);
        console.log(JSON.stringify({ historicalHashesPreserved: true, acceptedRollbackProbes: accepted, rejectedSqlProbes: rejected, immutableTablesProtected: 3 }));
    } finally { await client.$disconnect(); }
}
void main().catch(error => {
    let message = error instanceof Error ? error.message : "Unknown fixture failure";
    try { const settings = JSON.parse(process.env.JF_DISPOSABLE_FIXTURE ?? "null"); if (settings?.url) message = message.replaceAll(decodeURIComponent(new URL(settings.url).password), "[redacted]"); } catch { /* Never display configuration. */ }
    console.error(message.replace(/postgres(?:ql)?:\/\/[^\s]+/g, "[redacted database URL]")); process.exitCode = 1;
});
