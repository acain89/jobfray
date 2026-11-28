# Flat appointment booking fee, November 27, 2026

## Policy and immutable history

`jobfray-booking-fee-v3-2026-11-27` charges exactly 300 USD cents for new
appointment transactions, independently of worker subtotal. Existing scheduled
Service, Rental and Reservation contracts remain unchanged. Worker functionality
is free; workers collect all service payments independently. JobFray absorbs
processing expenses on its booking fee. No Connect, merchant payments or subscriptions.

`jobfray-platform-fees-v2-2026-11-23` remains readable and strictly validated:
unknown subtotal/quote 300; 0..3000 subtotal 200; 3001..7500 300;
7501..15099 400; 15100+ 500. Existing snapshots, events and refunds are never
repriced. Existing appointment retries retain their stored version, amount,
Stripe idempotency key, line-item name and disclosure. Historical quote receipts,
paid-session reconciliation and refunds remain supported, but no new quote
Checkout Session can be created, including from an unpaid historical quote.
Quote requests and acceptance are free; their replacement workflow is unavailable
and fails closed before new holds, payment creation or request persistence.

## Dependency inventory

- `lib/domain/fee-policy.ts`: authoritative current/historical calculations and recorded-policy validation.
- `lib/server/fees.ts`, `lib/server/checkout.ts`: server-calculated immutable snapshots and legacy checkout entry point.
- `lib/domain/types.ts`, `lib/core/model.ts`, `lib/core/documents.ts`: typed amounts, versioned disclosures and stored-document validation.
- `lib/core/booking.ts`: review binding, idempotent replay, quote guard, session creation, verified events and reconciliation.
- `lib/core/providers.ts`, `lib/integrations/stripe.ts`: explicit recorded policy at the provider boundary; card-only USD identity validation and signed webhook verification.
- `lib/core/administration.ts`, `lib/core/payment-operations.ts`: existing refund eligibility, recorded amounts, leases and retry limits retained.
- `components/PaymentDisclosures.tsx`, `components/core/RequestForm.tsx`, `components/core/Confirmation.tsx`, `app/terms/page.tsx`: current appointment disclosures and historical receipt disclosures.
- Prisma snapshot constraints, migration checksums, `scripts/phase6b/baseline.json` and acceptance readers: version-specific database integrity.
- Domain, booking, provider, worker, SQL and historical refund tests plus local smoke/sandbox verification scripts: new defaults and historical preservation.

## Additive migration and acceptance

`20261127000100_flat_booking_fee_v3` replaces only the v2 fee-policy check with
a disjunction retaining its exact historical formula and adding scheduled v3
300-cent validation. A new INSERT trigger binds v3 snapshot mode to the actual
same-business scheduled request. Existing immutability, identity, capacity,
foreign-key, role and lease protections remain. No rows are rewritten; no Prisma
schema change or previously applied migration edit is required.

The database catalog baseline appends migration eight and snapshot nine; all
prior checksums and catalog snapshots are retained. Acceptance readers derive the
final snapshot from the pinned migration count, retaining checksum verification.
The Phase 6B initializer is for a new unused database, not an upgrade procedure.
A future reviewed release must apply only the additive pending migration to the
accepted database, then re-establish catalog/role acceptance before Checkout can
be considered. No production migration or deployment was performed here.

Local acceptance: `node scripts/flat-fee-postgres.mjs` provisions a fresh owned,
loopback-only PostgreSQL 17 cluster with unique credentials, nonce, verified
cluster identity and restricted application role. It seeds v2 records under the
old migrations, applies migration eight through Prisma, compares financial row
hashes, exercises valid/invalid SQL and immutability, then runs fee regressions.
Its finally block stops the cluster and removes only nonce-owned storage.
Providers are mocked; logs contain synthetic data only.

## Release boundaries

Production Checkout stays disabled. This is not a claim that the fee is tax-exempt.
Required tax treatment, collection implementation if legally required, payment
acceptance and deployed migration/catalog verification remain release blockers.
No tax amount is invented or added by this change. Prior operational runbooks
retain historical amounts as evidence, rather than being retroactively rewritten.
A rollback to an older binary could create v2 transactions: keep Checkout disabled
through any rollback and obtain a reviewed compatible forward fix. Do not delete
v3 history or reverse the additive migration to make an old binary pass acceptance.

## Final local acceptance evidence

Baseline verified: branch `feat/jobfray-rebuild`, HEAD
`d9246d1ac293b6ab95e73f5ec640612289892b20`; only the pre-existing
normalized-equivalent `scripts/http-smoke.mjs` discrepancy existed before work.

| Check | Result |
| --- | --- |
| `node node_modules/typescript/bin/tsc --noEmit --incremental false` | Passed, zero errors |
| `node node_modules/eslint/bin/eslint.js . --max-warnings=0` | Passed, zero errors/warnings |
| `node --import ./scripts/verification-network-guard.mjs --import tsx --test tests/*.test.ts tests/*.test.mjs` | 352 passed, zero failures/cancellations/skips; baseline 343 plus nine new definitions |
| `node node_modules/prisma/build/index.js validate` | Passed with synthetic loopback port-9 datasource; no connection |
| `node scripts/flat-fee-postgres.mjs` | PostgreSQL 17, eight migrations; nine database-backed fee tests passed with zero skips |
| Historical migration acceptance | Four historical fee tiers plus a historical quote; financial row counts and hashes identical before/after |
| SQL constraints | 14 valid rollback probes, 10 rejected invalid probes; three immutable tables reject updates |
| Final changed-script lint and provider workflow rerun | Passed; nine mocked provider cases passed, including blocking payment creation for a historical quote |
| `git diff --check` | Passed |
| Historical files/catalog preservation | Seven migration checksums, eight preceding catalog snapshots, Prisma schema and dependency files unchanged |
| Disposable infrastructure cleanup | Cluster stopped; nonce-owned temporary storage removed |

All provider operations were mocked. Tests used a scrubbed environment; ordinary
regressions loaded the network guard and database-backed tests independently
verified their newly provisioned loopback cluster, nonce and restricted role.
No live Stripe interoperability, deployed database acceptance or production
payment acceptance is claimed. No production connections, deployments, commits,
pushes or environment changes occurred. All changes remain unstaged for review.
Disk was monitored during validation and stayed above 2 GiB; final free space was
approximately 14.33 GiB. The original HTTP smoke file remains untouched and
normalized-equivalent to HEAD. A credential-pattern scan of changed files found
no credential-shaped values; ignored validation logs are not included in Git.

## Exact changed-file inventory

The following 43 paths are this assignment's changes. The pre-existing
`scripts/http-smoke.mjs` status entry is excluded and preserved separately.

- `README.md`
- `app/terms/page.tsx`
- `components/PaymentDisclosures.tsx`
- `components/core/Confirmation.tsx`
- `components/core/ManagementForms.tsx`
- `components/core/Onboarding.tsx`
- `components/core/RequestForm.tsx`
- `docs/FINANCIAL_PROCESSING.md`
- `docs/STRIPE_PRODUCTION_CONFIGURATION.md`
- `lib/core/booking.ts`
- `lib/core/database-acceptance.ts`
- `lib/core/documents.ts`
- `lib/core/model.ts`
- `lib/core/providers.ts`
- `lib/domain/types.ts`
- `lib/integrations/stripe.ts`
- `lib/server/fees.ts`
- `scripts/branding-browser.mjs`
- `scripts/current-http-smoke.mjs`
- `scripts/deployment/control.cjs`
- `scripts/onboarding-postgres.mjs`
- `scripts/phase3-smoke.mjs`
- `scripts/phase6b/baseline.json`
- `scripts/phase6b/build-baseline.mjs`
- `scripts/phase6b/initialize.ts`
- `scripts/phase6b/local-verification.ts`
- `scripts/stripe-sandbox-verification.cjs`
- `tests/branding.test.ts`
- `tests/core.test.ts`
- `tests/customer-capabilities.test.ts`
- `tests/domain.test.ts`
- `tests/financial-worker.test.ts`
- `tests/phase6b-initialize.test.ts`
- `tests/provider-workflows.test.ts`
- `tests/schema-compatibility.test.ts`
- `tests/stabilization.test.ts`
- `docs/FLAT_BOOKING_FEE_V3.md`
- `lib/domain/fee-policy.ts`
- `prisma/migrations/20261127000100_flat_booking_fee_v3/migration.sql`
- `scripts/flat-fee-postgres.mjs`
- `tests/fee-migration-support.ts`
- `tests/flat-fee.test.ts`
- `tests/historical-fee-fixtures.ts`
