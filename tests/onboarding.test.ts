import test from "node:test";
import assert from "node:assert/strict";
import { MemoryRepository } from "../lib/core/repository";
import { register, consumeAccountToken, login } from "../lib/core/security";
import { readOnboarding, saveOnboarding, prepareOnboarding, finishOnboarding, slugAvailability } from "../lib/core/onboarding";
import { emptyOnboarding, onboardingDraft, onboardingRecord, setupConfiguration, setupHours, serveOptions } from "../lib/domain/onboarding";
import type { OnboardingDraft } from "../lib/domain/onboarding";
import type { BusinessMode } from "../lib/core/model";
import { MockGeocoder } from "../lib/core/providers";
import { autosave, publish, workspace } from "../lib/core/business";
import { storedDocument } from "../lib/core/documents";

const now = new Date("2026-11-27T12:00:00Z"), password = "Synthetic onboarding password 42!";
async function owner(repo = new MemoryRepository(), email = "setup@example.test", entry: "start" | "online" | "grow" = "start") {
  await register(repo, { email, password, entry }, now);
  const token = await repo.transaction([], async tx => (await tx.find("outbox", { destination: email, kind: "VERIFY_EMAIL" }))[0]!.body);
  await consumeAccountToken(repo, token, "VERIFY_EMAIL", null, now);
  const auth = await login(repo, email, password, now);
  return { repo, token: auth.token, email };
}
function details(mode: BusinessMode = "SERVICE", slug = "setup-business"): OnboardingDraft {
  const d = emptyOnboarding("start").draft;
  d.profile = { name: "Synthetic workshop", slug, category: "Local work", description: "A synthetic business for isolated acceptance", email: "public@example.test", phone: "+15125550123", address: "100 Test Lane, Austin, TX 78701", city: "Austin", zip: "78701", timeZone: "America/Chicago", addressPublic: false, directory: true };
  d.item = { ...d.item, mode, name: "First offering", description: "Synthetic offering description", amount: "12.34", priceKind: mode === "RENTAL" ? "HOURLY" : mode === "QUOTE" ? "VARIABLE" : "FIXED" };
  d.serving = mode === "RENTAL" ? ["DELIVERY", "PICKUP"] : ["VISIT", "TRAVEL"];
  return d;
}
async function prepared(mode: BusinessMode = "SERVICE") {
  const f = await owner();
  const saved = await saveOnboarding(f.repo, f.token, { revision: 0, draft: details(mode) }, now);
  return { ...f, ...(await prepareOnboarding(f.repo, f.token, saved.revision, new MockGeocoder(), now)) };
}
for (const entry of ["start", "online", "grow"] as const) test(`registration ${entry} survives verification and a fresh login`, async () => {
  const f = await owner(undefined, `${entry}@example.test`, entry);
  assert.equal((await readOnboarding(f.repo, f.token, now)).progress.draft.entry, entry);
  const second = await login(f.repo, f.email, password, now);
  assert.equal((await readOnboarding(f.repo, second.token, now)).progress.draft.entry, entry);
  await register(f.repo, { email: f.email, password: "Other synthetic password 42!", entry: "grow" }, now);
  assert.equal((await readOnboarding(f.repo, second.token, now)).progress.draft.entry, entry);
});
test("superseded registration cannot bind earlier credentials or context to verified ownership", async () => {
  const repo = new MemoryRepository(), email = "replaced@example.test";
  await register(repo, { email, password, entry: "start" }, now);
  const first = await repo.transaction([], async tx => (await tx.find("outbox", { kind: "VERIFY_EMAIL" }))[0]!.body);
  const replacement = "Replacement synthetic password 42!";
  await register(repo, { email, password: replacement, entry: "online" }, now);
  const second = await repo.transaction([], async tx => (await tx.find("outbox", { kind: "VERIFY_EMAIL" })).find(row => row.body !== first)!.body);
  await assert.rejects(consumeAccountToken(repo, first, "VERIFY_EMAIL", null, now));
  await consumeAccountToken(repo, second, "VERIFY_EMAIL", null, now);
  await assert.rejects(login(repo, email, password, now));
  const auth = await login(repo, email, replacement, now);
  assert.equal((await readOnboarding(repo, auth.token, now)).progress.draft.entry, "online");
});
test("partial answers persist privately and resume after a new session", async () => {
  const f = await owner(), d = emptyOnboarding("start").draft;
  d.profile.name = "Partly typed "; d.profile.address = "Private incomplete home"; d.step = 2;
  await saveOnboarding(f.repo, f.token, { revision: 0, draft: d }, now);
  const auth = await login(f.repo, f.email, password, now), result = await readOnboarding(f.repo, auth.token, now);
  assert.deepEqual(result.progress.draft, d); assert.equal(result.progress.completedAt, null); assert.equal(result.business, null);
  assert.equal((await workspace(f.repo, auth.token, now)).account.onboarding?.draft.profile.name, "Partly typed ");
});
test("competing autosaves are compare-and-swap protected", async () => {
  const f = await owner(); const d = details();
  const results = await Promise.allSettled([saveOnboarding(f.repo, f.token, { revision: 0, draft: d }, now), saveOnboarding(f.repo, f.token, { revision: 0, draft: { ...d, step: 1 } }, now)]);
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  assert.equal((await readOnboarding(f.repo, f.token, now)).progress.revision, 1);
});
test("partial draft contract rejects unknown keys, unsupported methods and oversized data", () => {
  const d = details(); assert.deepEqual(onboardingDraft(d), d);
  for (const invalid of [{ ...d, serving: ["REMOTE"] }, { ...d, serving: ["SHIPPING"] }, { ...d, serving: ["VISIT", "VISIT"] }, { ...d, profile: { ...d.profile, description: "x".repeat(2001) } }, { ...d, businessId: "someone-else" }, { ...d, entry: "admin" }]) assert.throws(() => onboardingDraft(invalid));
  assert.throws(() => onboardingRecord({ ...emptyOnboarding(), completedAt: "invalid" }));
});
for (const mode of ["SERVICE", "RENTAL", "QUOTE", "RESERVATION"] as const) test(`${mode} uses existing offering and fulfillment contracts`, async () => {
  const d = details(mode);
  if(mode!=="SERVICE"){assert.throws(()=>setupConfiguration(d),/services/);await assert.rejects(prepared(mode),/services/);assert.equal(onboardingDraft(d).item.mode,mode);return;}
  const config = setupConfiguration(d);
  assert.equal(config.mode, mode); assert.deepEqual([...config.fulfillments].sort(), ["MOBILE", "STOREFRONT"]);
  assert.equal(config.radiusMiles, 10);
  if ("cents" in config.price) assert.equal(config.price.cents, 1234);
  const f = await prepared(mode); assert.equal(f.business.status, "DRAFT"); assert.equal(f.progress.completedAt, null);
  const read = await readOnboarding(f.repo, f.token, now); assert.equal(read.offerings.length, 1); assert.equal(read.offerings[0]!.configurations[0]!.mode, mode);
  const resources = await f.repo.transaction([], tx => tx.find("resources", {})); assert.equal(resources.length, 1);
  assert.deepEqual(serveOptions(mode).map(o => o.value), ["VISIT", "TRAVEL"]);
});
test("only relevant radius, pricing and calendar values are accepted", () => {
  const d = details(); d.serving = ["VISIT"]; d.item.radius = "not relevant"; assert.equal(setupConfiguration(d).radiusMiles, 0);
  d.serving = ["TRAVEL"]; assert.throws(() => setupConfiguration(d)); d.item.radius = "5";
  d.item.amount = "12.345"; assert.throws(() => setupConfiguration(d)); d.item.priceKind = "QUOTE_REQUIRED"; assert.equal(setupConfiguration(d).price.kind, "QUOTE_REQUIRED");
  d.schedule.close = "08:00"; assert.throws(() => setupHours(d)); d.schedule.close = "17:00"; d.schedule.days = []; assert.throws(() => setupHours(d));
  d.serving = ["PICKUP"]; assert.throws(() => setupConfiguration(d));
});
test("mobile base address stays private even if a client submits public=true", async () => {
  const f = await owner(), d = details(); d.serving = ["TRAVEL"]; d.profile.addressPublic = true;
  await saveOnboarding(f.repo, f.token, { revision: 0, draft: d }, now);
  assert.equal((await prepareOnboarding(f.repo, f.token, 1, new MockGeocoder(), now)).business.addressPublic, false);
});
test("public visits address requires explicit opt-in", async () => {
  const f = await prepared(); assert.equal(f.business.addressPublic, false);
  const d = f.progress.draft; d.profile.addressPublic = true;
  await saveOnboarding(f.repo, f.token, { revision: f.progress.revision, draft: d }, now);
  assert.equal((await prepareOnboarding(f.repo, f.token, f.progress.revision + 1, new MockGeocoder(), now)).business.addressPublic, true);
});
test("concurrent preparation cannot duplicate business, offering or resource", async () => {
  const f = await owner(); await saveOnboarding(f.repo, f.token, { revision: 0, draft: details() }, now);
  const outcomes = await Promise.allSettled(Array.from({ length: 4 }, () => prepareOnboarding(f.repo, f.token, 1, new MockGeocoder(), now)));
  assert.equal(outcomes.filter(r => r.status === "fulfilled").length, 1);
  for (const table of ["businesses", "offerings", "resources"] as const) assert.equal(await f.repo.transaction([], tx => tx.count(table, {})), 1);
  const { progress } = await readOnboarding(f.repo, f.token, now);
  const saved = await saveOnboarding(f.repo, f.token, { revision: progress.revision, draft: progress.draft }, now);
  await prepareOnboarding(f.repo, f.token, saved.revision, new MockGeocoder(), now);
  for (const table of ["businesses", "offerings", "resources"] as const) assert.equal(await f.repo.transaction([], tx => tx.count(table, {})), 1);
});
test("invalid preparation and geocoding failure leave no partial business", async () => {
  const f = await owner(), d = details(); d.schedule.capacity = "0";
  await saveOnboarding(f.repo, f.token, { revision: 0, draft: d }, now);
  await assert.rejects(prepareOnboarding(f.repo, f.token, 1, new MockGeocoder(), now));
  d.schedule.capacity = "1"; await saveOnboarding(f.repo, f.token, { revision: 1, draft: d }, now);
  await assert.rejects(prepareOnboarding(f.repo, f.token, 2, { address: async () => { throw Error("Synthetic geocoder unavailable"); }, zip: async () => ({ latitude: 30, longitude: -97 }) }, now));
  for (const table of ["businesses", "offerings", "resources"] as const) assert.equal(await f.repo.transaction([], tx => tx.count(table, {})), 0);
});
test("cross-business resource tampering fails atomically and read access stays scoped", async () => {
  const a = await prepared(), b = await owner(a.repo, "second@example.test");
  const d = details("SERVICE", "second-business"); await saveOnboarding(b.repo, b.token, { revision: 0, draft: d }, now);
  const own = await prepareOnboarding(b.repo, b.token, 1, new MockGeocoder(), now);
  await b.repo.transaction([], async tx => { const account = (await tx.find("accounts", { email: b.email }))[0]!; account.onboarding = { ...own.progress, resourceId: a.progress.resourceId }; await tx.put("accounts", account); });
  await assert.rejects(prepareOnboarding(b.repo, b.token, own.progress.revision, new MockGeocoder(), now), /Record not found/);
  assert.equal((await readOnboarding(a.repo, a.token, now)).business!.slug, "setup-business");
  assert.equal((await readOnboarding(b.repo, b.token, now)).business!.slug, "second-business");
  assert.equal((await slugAvailability(b.repo, b.token, "setup-business", now)).available, false);
  await assert.rejects(readOnboarding(b.repo, undefined, now));
});
test("setup cannot complete before publication, while suspended, or with unsaved published content", async () => {
  const f = await prepared(); await assert.rejects(finishOnboarding(f.repo, f.token, now));
  await publish(f.repo, f.token, f.business.id, now); await finishOnboarding(f.repo, f.token, now); await finishOnboarding(f.repo, f.token, now);
  const done = await readOnboarding(f.repo, f.token, now); assert.equal(done.progress.completedAt, now.toISOString());
  await assert.rejects(saveOnboarding(f.repo, f.token, { revision: done.progress.revision, draft: done.progress.draft }, now));
  const business = done.business!; await autosave(f.repo, f.token, business.id, business.revision, { ...business.draft, headline: "Changed saved draft" }, now);
  await assert.rejects(finishOnboarding(f.repo, f.token, now));
  await f.repo.transaction([], async tx => { const row = (await tx.get("businesses", business.id))!; row.status = "SUSPENDED"; await tx.put("businesses", row); });
  await assert.rejects(finishOnboarding(f.repo, f.token, now));
});
test("legacy account documents remain valid without progress; malformed progress fails closed", async () => {
  const f = await owner(); const account = await f.repo.transaction([], async tx => (await tx.find("accounts", { email: f.email }))[0]!);
  delete account.onboarding; assert.equal(storedDocument("accounts", account).onboarding, undefined);
  assert.throws(() => storedDocument("accounts", { ...account, onboarding: { version: 99 } }));
  await assert.rejects(saveOnboarding(f.repo, f.token, { revision: 0, draft: { ...emptyOnboarding().draft, step: 5 } }, now));
});
