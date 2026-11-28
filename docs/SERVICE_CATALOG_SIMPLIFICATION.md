# Service catalog simplification, November 27, 2026

Assignment 4 checkpoint: `0209ccf1eb752cc04c1fa602f08c9dd3ff224dad`.
Its 43 reviewed fee-policy files were committed locally with the authorized
message. The pre-existing HTTP smoke line-ending discrepancy was excluded.
Assignment 5 remains uncommitted for review.

## Active contracts

Every new offering has `catalogVersion: 2` and exactly one `SERVICE`
configuration. Its price is exactly one of:

- `{kind: "FIXED", cents: number}`: a guaranteed advertised fixed service price.
- `{kind: "ESTIMATED", minimumCents: number, maximumCents: number}`: an explicitly
  labeled estimate, not a guaranteed fixed price. Maximum must exceed minimum.
- `{kind: "QUOTE_REQUIRED"}`: a free custom quote is required; submission is
  unavailable until the separately approved free quote workflow is implemented.

All monetary numbers are nonnegative safe integer cents. Inapplicable fields,
fractions, strings, unsafe integers, inverted/equal ranges and obsolete pricing
choices are rejected. Fixed zero and a zero estimated minimum are supported.
No arbitrary service-count limit is introduced. Owner/public catalog reads
paginate storage instead of treating the repository's collection limit as a
service ceiling.

Each service retains its name, description, optional photos, estimated duration
(15-1440 minutes), buffers, minimum notice, same-business resource and shared
capacity/hours. Fulfillment is MOBILE, STOREFRONT or both. Mobile service radius
must be positive and no greater than the existing 500-mile contract; storefront
fulfillment does not require a customer address. Precise mobile eligibility is
still checked server-side. Private operating addresses remain private.

## Booking and financial boundaries

Review and immutable snapshots include `servicePrice` with the exact selected
fixed amount or both estimated bounds. Estimated service subtotal and unit amount
are null: a minimum estimate is never presented as a guaranteed subtotal. Snapshot
labels explain direct worker payment. Review binding compares parsed price facts,
independently of JSON object key order. Catalog changes cannot reprice replayed
requests, confirmations, events or refunds.

The only Stripe Checkout amount remains the versioned 300-cent JobFray booking
fee. Advertised worker prices are never charged by JobFray. Quote-required
services reject preview/Checkout before holds, requests, provider intents or
address geocoding. Quote submission remains unavailable; quote acceptance and
response workflows are not implemented. No Connect, subscriptions, tax assumption
or payment activation is introduced.

## Historical compatibility and interfaces

Rental, Reservation, historical Quote and older Service pricing contracts remain
readable. Their enums, tables, financial facts and all applied migrations remain
unchanged. No new retired configuration can be created or appended, changed or
reactivated through the service writer or SQL catalog boundary. Existing retired
configurations and resource links may be retained while editing metadata or an
existing Service configuration; changing Service pricing must use the approved
price types. Old starting-price/variable services require an explicit approved
choice when edited. Historical data is not silently converted.

The dashboard and guided setup expose only Service and its three pricing types.
Previously saved retired setup drafts remain readable but cannot prepare a new
retired offering. Existing authorization, registration, scheduling and publication
controls are reused. This is not an onboarding or dashboard redesign.

Public sites and discovery project only Service configurations. Obsolete mode
filters are removed. Requests for an unavailable retired mode on a public service
route return 404. Historical confirmations, reconciliations and refunds continue
using recorded facts; historical core scheduling contracts remain available for
compatibility and regression verification.

## Additive database migration

`20261127000200_service_catalog_v2` adds invoker-only service-price validation,
a catalog write trigger, a snapshot consistency check and a request-bound snapshot
trigger. The latter resolves the offering through the actual same-business request,
not an untrusted snapshot offering ID. Both estimated bounds must match the
selected configuration; quote-required services cannot gain paid snapshots.
The new guards also cover estimated prices edited into a retained mixed historical
offering. Existing immutability, identity, tenant, capacity and fee constraints
remain in force.

The existing directory refresh function is replaced additively to project only
Service configurations and retain their price facts. Only that derived public
projection is rebuilt; no offering or financial history is rewritten. Existing
GIN/text/geographic indexes remain applicable.

The active catalog uses the existing `JfOffering.document` JSON aggregate. Its
service amounts are informational, so no new relational money column or Prisma
schema change is necessary. `lib/domain/service-catalog.ts` defines the shared
active price contract. The old typed `OfferingMode`/catalog mapping contracts and
Prisma enums remain historical compatibility contracts; no active writer uses
them to create new offerings.

The acceptance baseline appends migration nine and catalog snapshot ten while
preserving all eight preceding migration checksums and nine catalog snapshots.
The new migration pins invoker schema resolution to public, including the prior
snapshot trigger, so both Prisma and the accepted SQL runner produce the same
final catalog. Disposable per-schema tests substitute only their owned schema.
The initializer's existing outer transaction and checksum/role checks remain intact.
No production migration is authorized or performed by this assignment.

## Acceptance procedure and release prerequisites

Use the fresh-cluster `scripts/service-catalog-postgres.mjs` harness for migration,
projection, snapshot rejection and service cases; `scripts/flat-fee-postgres.mjs`
retains database-backed historical fee/refund verification. Both independently
provision loopback-only PostgreSQL 17 with unique credentials, verified cluster
identity, nonce-owned storage and restricted application roles. Historical
multi-mode fixtures are seeded before migration nine; no production bypass exists.
All providers are mocked. Temporary clusters are stopped and owned storage removed.

Before any future release, review the additive migration, backup/rollback plan,
restricted-role catalog acceptance and tax requirements. Keep maintenance,
Checkout and launch restrictions in place. Free quote submission is still a
separate assignment. Do not roll back by deleting new catalog or financial data.

## Reviewed file inventory

Assignment 5 changes the following 39 paths. The pre-existing
`scripts/http-smoke.mjs` line-ending status entry is preserved and excluded.

- `README.md`
- `app/find/page.tsx`
- `app/request/[slug]/[offeringId]/page.tsx`
- `components/core/ManagementForms.tsx`
- `components/core/Onboarding.tsx`
- `components/core/RequestForm.tsx`
- `components/core/SiteView.tsx`
- `lib/core/booking.ts`
- `lib/core/business.ts`
- `lib/core/discovery.ts`
- `lib/core/documents.ts`
- `lib/core/model.ts`
- `lib/core/onboarding.ts`
- `lib/core/validation.ts`
- `lib/domain/onboarding.ts`
- `lib/domain/types.ts`
- `scripts/branding-browser.mjs`
- `scripts/flat-fee-postgres.mjs`
- `scripts/onboarding-browser.mjs`
- `scripts/onboarding-postgres.mjs`
- `scripts/phase3-smoke.mjs`
- `scripts/phase6b/baseline.json`
- `scripts/phase6b/initialize.ts`
- `scripts/phase6b/local-verification.ts`
- `tests/branding.test.ts`
- `tests/core.test.ts`
- `tests/fee-migration-support.ts`
- `tests/onboarding.test.ts`
- `tests/phase6b-initialize.test.ts`
- `tests/provider-fixtures.ts`
- `tests/schema-compatibility.test.ts`
- `docs/SERVICE_CATALOG_SIMPLIFICATION.md`
- `lib/domain/service-catalog.ts`
- `prisma/migrations/20261127000200_service_catalog_v2/migration.sql`
- `scripts/local-browser-options.mjs`
- `scripts/service-catalog-browser.mjs`
- `scripts/service-catalog-postgres.mjs`
- `tests/historical-catalog-fixtures.ts`
- `tests/service-catalog.test.ts`

## Final local acceptance results

| Command/check | Result |
| --- | --- |
| `node node_modules/typescript/bin/tsc --noEmit --incremental false` | Passed, zero errors |
| `node node_modules/eslint/bin/eslint.js . --max-warnings=0` | Passed, zero errors/warnings |
| `node --import ./scripts/verification-network-guard.mjs --import tsx --test tests/*.test.ts tests/*.test.mjs` | 363 passed, zero failures/cancellations/skips; 352 checkpoint cases plus 11 new catalog definitions |
| `node node_modules/prisma/build/index.js validate` | Passed with synthetic port-9 datasource; no database connection |
| `node --import ./scripts/verification-network-guard.mjs node_modules/next/dist/bin/next build --webpack` | Passed with local sandbox configuration |
| `node scripts/service-catalog-postgres.mjs` | Fresh PostgreSQL 17, all nine migrations, 11 catalog cases passed, zero skips |
| `node scripts/flat-fee-postgres.mjs` | Fresh PostgreSQL 17, nine fee/refund cases passed, including all four historical fee tiers |
| Migration/history SQL probes | Financial row hashes preserved; 14 valid/10 invalid fee probes, 3 valid/14 invalid service probes, 2 valid/5 invalid service-snapshot probes; retired configuration removal rejected |
| `node scripts/phase3-smoke.mjs` | HTTP registration, verification, login, CSRF, rejected retired/invalid catalog writes, publication, private location, discovery, QR/media and idempotent estimated-service mock booking/confirmation/calendar passed |
| `node scripts/service-catalog-browser.mjs` | Actual installed Chromium: service editor save/readback, bounds, fulfillment, capacity, public estimates, retired URL rejection, free-quote API/UI rejection, discovery, keyboard/PWA checks; 20 responsive accessibility scans, zero violations/page errors |
| `node scripts/onboarding-browser.mjs` | All three registration contexts, saved progress/resume, guided service setup, private addresses, designer/autosave/publication, per-service questions and retired setup rejection; 24 responsive accessibility scans, zero violations; 12 ignored screenshots |
| `git diff --check` | Passed |

The price-validation cases include malformed/incompatible fields, inverted/equal
ranges, unsafe or fractional cents, and tampered review/snapshot facts. The
service-count case creates 126 new services and reads all 127 records (including
the historical fixture), exercising storage pagination past 100. Legacy starting
and variable pricing render an explicit required pricing choice; they are not
silently converted to fixed or quote-required pricing.

The final application/test source hashes were unchanged throughout the final
TypeScript/lint/regression/build/API/browser/PostgreSQL acceptance pass. Browser
checks used an existing Program Files Chrome installation; no dependencies or
browser binaries were downloaded. All provider operations were mocked. Both
fresh PostgreSQL clusters were stopped and their verified owned storage removed.
Historical migration checksums/catalog prefixes and Prisma/dependency files were
checked against the checkpoint. Credential/artifact scanning and final diff
validation passed; generated evidence remains ignored.

Assignment 5 has 39 uncommitted paths (31 modified, eight new), nothing staged,
plus the separately preserved HTTP smoke discrepancy. Branch and HEAD remain
`feat/jobfray-rebuild` / `0209ccf1eb752cc04c1fa602f08c9dd3ff224dad`.
Final available C: storage: approximately 16.647 GiB; monitoring never crossed the 2 GiB stop threshold.

No production database, Stripe object, environment configuration, release gate,
remote Git branch or deployment was changed. RF and RFL were untouched. Only the
explicitly authorized Assignment 4 checkpoint was committed.

Remaining boundaries: free quote submission/response is deliberately unavailable;
production migration/catalog acceptance, tax determination and subsequent release
approval remain separate. Physical-device/mobile-screen-reader behavior is not
claimed from headless browser checks. Historical businesses without Service enabled
can enable it by saving the existing Business information form; retired flags are
retained without exposing new retired mode choices.
