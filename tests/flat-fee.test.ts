import {bookingAcceptance} from "../lib/policies/booking-consent";
import {attachFinancialFixture} from "./financial-provider-fixture";
import test from "node:test";
import assert from "node:assert/strict";
import { fixture, input, now } from "./provider-fixtures";
import { BOOKING_FEE_POLICY, LEGACY_FEE_POLICY, bookingFee, historicalPlatformFee, recordedFee } from "../lib/domain/fee-policy";
import { disclosureForPolicy } from "../lib/core/model";
import { BookingService } from "../lib/core/booking";
import { storedDocument } from "../lib/core/documents";
import { saveOffering } from "../lib/core/business";
import { requestRefund } from "../lib/core/administration";
import { PaymentOperations } from "../lib/core/payment-operations";
import { StripeAdapter } from "../lib/integrations/stripe";
import type { Repository } from "../lib/core/repository";

test("v3 appointments are exactly 300 cents independently of worker subtotal", () => {
    for (const mode of ["SERVICE", "RENTAL", "RESERVATION"] as const)
        for (const subtotal of [null, 0, 1, 3000, 3001, 7500, 7501, 15099, 15100, Number.MAX_SAFE_INTEGER]) assert.equal(bookingFee(mode, subtotal), 300);
    for (const invalid of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => bookingFee("SERVICE", invalid));
    assert.throws(() => bookingFee("QUOTE", null), /free.*unavailable/i);
});
test("recorded policies reject unknown versions, wrong tier amounts and quote v3 snapshots", () => {
    const base = { mode: "SERVICE", underlyingSubtotalCents: 3000, pricingPolicyVersion: BOOKING_FEE_POLICY, platformFeeCents: 300 };
    assert.equal(recordedFee(base), 300);
    for (const amount of [0, 1, 200, 400, 500, 301, NaN]) assert.throws(() => recordedFee({ ...base, platformFeeCents: amount }));
    assert.throws(() => recordedFee({ ...base, pricingPolicyVersion: "unknown" }));
    assert.throws(() => recordedFee({ ...base, mode: "QUOTE" }));
    assert.equal(recordedFee({ ...base, pricingPolicyVersion: LEGACY_FEE_POLICY, platformFeeCents: 200 }), 200);
    assert.throws(() => recordedFee({ ...base, pricingPolicyVersion: LEGACY_FEE_POLICY }));
    assert.equal(recordedFee({ ...base, mode: "QUOTE", underlyingSubtotalCents: null, pricingPolicyVersion: LEGACY_FEE_POLICY }), 300);
    assert.match(disclosureForPolicy(LEGACY_FEE_POLICY), /request delivery/);
    assert.match(disclosureForPolicy(BOOKING_FEE_POLICY), /flat \$3/);
});
test("new requests bind the server-calculated v3 amount and reject tampered review/duplicate identities", async () => {
    const f = await fixture(), s = input(f), review = await f.service.preview(s, now);
    assert.equal(review.platformFeeCents, 300); assert.equal(review.pricingPolicyVersion, BOOKING_FEE_POLICY);
    await assert.rejects(f.service.checkout(s, f.capability, "tampered", now, "synthetic-browser-capability-binding", { ...review, platformFeeCents: 200 }), /changed/);
    await assert.rejects(f.service.checkout(s, f.capability, "tampered-policy", now, "synthetic-browser-capability-binding", { ...review, pricingPolicyVersion: LEGACY_FEE_POLICY }), /changed/);
    assert.equal(await f.repo.transaction([], tx => tx.count("requests", {})), 0);
    const r = await f.service.checkout(s, f.capability, "v3-request", now, "synthetic-browser-capability-binding", review);
    const intent = await f.service.intent(r.requestId, r.confirmationToken, now,bookingAcceptance()); assert.equal(intent.amountCents, 300);
    const event = f.payments.event(intent); await Promise.all(Array.from({ length: 5 }, () => f.service.paymentEvent(event.payload, event.signature, now)));
    assert.equal(await f.repo.transaction([], tx => tx.count("events", { requestId: r.requestId })), 1);
    assert.equal((await f.service.confirmation(r.confirmationToken)).status, "CONFIRMED");
    const bad = f.payments.signed({ eventId: "different-request-identity", intentId: intent.id, paymentId: "unrelated-payment", requestId: "other-request", amountCents: 300, currency: "USD" });
    await assert.rejects(f.service.paymentEvent(bad.payload, bad.signature, now));
});
test("quote-only preview, checkout and payment creation fail closed without holds or provider calls", async () => {
    const f = await fixture(), s = input(f, "QUOTE");
    await assert.rejects(f.service.preview(s, now), /free.*unavailable/i);
    await assert.rejects(f.service.checkout(s, f.capability, "free-quote-blocked", now, "synthetic-browser-capability-binding"), /free.*unavailable/i);
    for (const table of ["requests", "snapshots", "allocations", "events"] as const) assert.equal(await f.repo.transaction([], tx => tx.count(table, {})), 0);
    let calls = 0;
    const stripe = new StripeAdapter({ key: "sk_test_synthetic", webhookSecrets: ["whsec_synthetic"], account: "acct_synthetic", live: false, origin: "https://jobfray.example.test", integrationId: "synthetic" }, async () => { calls++; throw Error("Provider must not be called"); });
    for (const amount of [0, 200, 400, 500, 301]) await assert.rejects(stripe.create({ requestId: "request", amountCents: amount, currency: "USD", idempotencyKey: "invalid" }));
    await assert.rejects(stripe.create({ requestId: "quote", mode: "QUOTE", amountCents: 300, currency: "USD", idempotencyKey: "quote" }), /free.*unavailable/i);
    assert.equal(calls, 0);
});

for (const subtotal of [0, 3001, 7501, 15100]) test(`historical v2 fee/refund remains recorded at subtotal ${subtotal}`, async () => {
    const f = await fixture();
    await saveOffering(f.repo, f.owner.token, f.business.id, f.offering.id, { name: f.offering.name, description: f.offering.description, photos: f.offering.photos, active: true, resourceId: f.resource.id, configurations: f.offering.configurations.map(c => c.mode === "SERVICE" ? { ...c, price: { kind: "FIXED", cents: subtotal } } : c) }, now);
    // Test-only pre-insert fixture projection represents an old persisted snapshot.
    // No existing immutable row is edited, and no production creation switch is introduced.
    const legacy: Repository = { transaction: (locks, fn) => f.repo.transaction(locks, tx => fn({ ...tx, put: async (table, row) => {
        if (table === "snapshots") { const s = storedDocument("snapshots", row); await tx.put("snapshots", { ...s, pricingPolicyVersion: LEGACY_FEE_POLICY, platformFeeCents: historicalPlatformFee(s.mode, s.underlyingSubtotalCents), policyDisclosureVersion: "jf-facilitation-v1" }); }
        else await tx.put(table, row);
    } })) };
    const service = new BookingService(legacy, f.geo, f.payments, "synthetic-confirmation-signing-key-123456789"), s = input(f), key = "historical-" + subtotal;
    await service.checkout(s, f.capability, key, now, "synthetic-browser-capability-binding");
    const r = await service.checkout(s, f.capability, key, now, "synthetic-browser-capability-binding"), expected = historicalPlatformFee("SERVICE", subtotal);
    assert.equal(r.snapshot.pricingPolicyVersion, LEGACY_FEE_POLICY); assert.equal(r.snapshot.platformFeeCents, expected);
    const before = structuredClone(r.snapshot), intent = await service.intent(r.requestId, r.confirmationToken, now,bookingAcceptance()); assert.equal(intent.amountCents, expected);
    const event = f.payments.event(intent); await service.paymentEvent(event.payload, event.signature, now);
    const admins = ["owner@example.test"], refund = await requestRefund(legacy, f.owner.token, admins, f.business.id, r.requestId, "DISCRETIONARY", now);
    let calls = 0;
    const stripe = new StripeAdapter({ key: "sk_test_synthetic", webhookSecrets: ["whsec_synthetic"], account: "acct_synthetic", live: false, origin: "https://jobfray.example.test", integrationId: "synthetic" }, async url => {
        if (url.endsWith("/account")) return Response.json({ id: "acct_synthetic" });
        assert.ok(url.endsWith("/refunds")); calls++; return Response.json({ id: "re_historical_" + subtotal, payment_intent: refund.paymentId, currency: "usd", amount: expected, status: "succeeded" });
    });
    const operations = new PaymentOperations(legacy, attachFinancialFixture(stripe,legacy), service, admins); await operations.run(now); await operations.run(now);
    assert.equal(calls, 1); assert.equal((await legacy.transaction([], tx => tx.get("refunds", refund.id)))?.amountCents, expected);
    const receipt = await service.confirmation(r.confirmationToken); assert.equal(receipt.refundState, "REFUNDED"); assert.deepEqual(receipt.snapshot, before);
    assert.equal(await legacy.transaction([], tx => tx.count("events", { requestId: r.requestId })), 1);
});


test("Stripe creation preserves legacy retry payloads and binds the new policy", async () => {
    const bodies: string[] = [];
    const stripe = new StripeAdapter({ key: "sk_test_synthetic", webhookSecrets: ["whsec_synthetic"], account: "acct_synthetic", live: false, origin: "https://jobfray.example.test", integrationId: "synthetic" }, async (url, init) => {
        if (url.endsWith("/account")) return Response.json({ id: "acct_synthetic" });
        const body = String(init?.body); bodies.push(body); const data = new URLSearchParams(body);
        return Response.json({ id: "cs_synthetic", url: "https://checkout.stripe.com/c/pay/synthetic", livemode: false, mode: "payment", currency: "usd", client_reference_id: "request", metadata: { jobfray_request_id: "request" }, payment_method_types: ["card"], amount_total: Number(data.get("line_items[0][price_data][unit_amount]")) });
    }, () => now.getTime());
    const legacy = { requestId: "request", amountCents: 200, currency: "USD" as const, idempotencyKey: "stable", mode: "SERVICE" as const, underlyingSubtotalCents: 0, pricingPolicyVersion: LEGACY_FEE_POLICY };
    await stripe.create(legacy); await stripe.create(legacy);
    assert.equal(bodies[0], bodies[1]);
    const old = new URLSearchParams(bodies[0]);
    assert.equal(old.has("metadata[jobfray_pricing_policy]"), false);
    assert.equal(old.get("line_items[0][price_data][product_data][name]"), "JobFray platform facilitation fee");
    assert.equal(old.get("custom_text[submit][message]"), disclosureForPolicy(LEGACY_FEE_POLICY).slice(0, 1200));
    await stripe.create({ ...legacy, amountCents: 300, pricingPolicyVersion: BOOKING_FEE_POLICY });
    const current = new URLSearchParams(bodies[2]);
    assert.equal(current.get("metadata[jobfray_pricing_policy]"), BOOKING_FEE_POLICY);
    assert.equal(current.get("line_items[0][price_data][unit_amount]"), "300");
});
