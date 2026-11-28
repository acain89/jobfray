# Simplified worker onboarding, November 27, 2026

Assignment 5 checkpoint: `a6f6b3a17d11cce9622916550999add156dddaff`
(`feat: simplify JobFray service catalog`). Its exact 39-file inventory,
validation evidence, historical compatibility and credential/artifact safety
were reviewed before committing locally. The HTTP smoke line-ending discrepancy
was excluded. Assignment 6 remains uncommitted.

## Six-step owner experience

1. **Business information:** business name, private worker name, reused account
   email (editable contact address), phone, brief public description and free
   subdomain choice. Account and worker details are explicitly distinguished
   from public business information. No payment information is collected.
2. **Services:** concise names/descriptions, fixed price, estimated range or
   custom quote required, estimated duration and mobile/storefront/both per
   service. Add/remove services without an arbitrary count ceiling.
3. **Service location:** private operating address, city/ZIP, time zone and a
   radius only for services that travel. Storefronts show approximate city/ZIP;
   no precise private operating address or coordinates appear on the website.
4. **Licensing and insurance:** two independently answered questions, each
   initially unanswered, with Yes/No/Not applicable choices. No answer implies
   independent verification or a legal exemption.
5. **Availability:** per-weekday hours, concurrent capacity (one by default),
   per-service setup/travel buffers and minimum notice. Exceptions and blocked
   time are available in an optional section. Duration is not asked twice.
6. **Website preparation:** the existing three color reels, three button styles,
   five lettering styles, live mobile preview and autosaving builder are reused.
   A final public-information review and explicit publication action complete setup.

The roughly 15-minute objective guides defaults and question count; it is not a
measured human-completion guarantee. No marketing, dashboard, builder, domain or
financial redesign is included. The Business dashboard gains only the worker
name/declaration editor needed for subsequent authorized editing.

## Persistence and compatibility

The aggregate record remains `version: 1`; new drafts carry `flowVersion: 2`.
Existing drafts without that field remain readable exactly as stored. Owners
explicitly choose to review them in the simplified flow; the original full draft
is retained privately in `legacyDraft`. Retired primary offering references are
retained as `legacyOfferingId` while new service configuration is reviewed.
Existing shared hours/capacity are loaded during upgrade, not replaced with new
account defaults. Retired pricing/fulfillment is not silently treated as a new
service: an explicit approved pricing choice filters unsupported active options,
while the original answers remain archived.

Drafts retain server autosave, revision/CAS protection, visibility saving,
sign-out/resume and conflict errors. Large autosaves avoid the browser keepalive
body ceiling; ordinary HTTP safety/body bounds still apply. Additional services
use validated opaque keys and server-owned offering ID mappings; prototype keys,
duplicate keys and client-supplied persistence references are rejected.
Preparation atomically writes the owner-scoped business, shared resource, all
services and declarations. Removed prepared services are deactivated, never
deleted. Existing resource exceptions/blocks and promised capacity protections
remain. A server-created preparation fingerprint prevents publication/completion
when saved setup answers have changed without being prepared again. Builder
content is flushed through the existing draft-flush hook before publication.

## Declarations, privacy and authorization

Each declaration stores `{answer, confirmedAt}` independently. The timestamp is
created by the server on confirmation/answer change; clients cannot submit one.
Unchanged answers retain their prior confirmation time. The authenticated
`save-worker-details` operation supports independent field patches. The editor
sends only changed fields, so an insurance edit does not resubmit a stale license
answer. Both initial declarations and a worker name are required before a new
business can publish; No and Not applicable are valid responses.

`workerName` and the full declaration records are private business metadata.
Public projections contain only positive booleans. The website and preview label
positive responses **self-reported**, with an explicit **not independently
verified** qualification. Negative/N/A responses and confirmation timestamps are
not advertised publicly. Selecting Not applicable does not establish a legal
exemption. New worker operating addresses stay private, including against a client
that submits `addressPublic: true`. Existing explicit historical public-address
settings remain compatible. Contact details remain off public sites/discovery;
existing private confirmed-request contact/address controls remain unchanged.

Existing session verification, ownerScope checks, CSRF/origin enforcement and
cross-business resource/record checks protect all new writes. The three entry
contexts still use the same registration/account architecture. No password or
authentication policy changes were made.

## Schema and migration

No Prisma schema/column change is necessary: existing JSON aggregates carry the
new typed optional fields, preserving historical business/account documents.
`20261127000300_worker_onboarding_v2` adds JSON consistency checks, separate
answer/timestamp validation, private-address enforcement and a non-downgradable
new-worker publication marker. Incomplete drafts remain valid; incomplete new
published profiles are rejected. Old records without the new marker remain valid.

The additive migration also canonicalizes only CR/LF formatting of the newer
invoker function definitions so Prisma and psql produce the same final catalog.
Function identities, dependencies, permissions and financial logic remain intact.
All nine prior migration files/checksums and ten catalog snapshots are preserved;
the new migration/snapshot are appended. The fresh PostgreSQL harness reproduces
historical Prisma execution before applying the new migration, seeds historical
multi-mode records before their retirement boundary, and compares financial hashes.
The old onboarding PostgreSQL command delegates to this current isolated harness.

## Preserved boundaries and remaining work

The 300-cent booking fee, immutable snapshots, payment/refund rules and production
Checkout restrictions are unchanged. Quote submission/response remains unavailable.
No Product mode, Connect, merchant payment, subscription, custom-domain redesign,
Turnstile, customer blocking or licensing verification service is introduced.

Production migration/catalog acceptance and release authorization remain separate.
Physical-device/screen-reader behavior and a timed human onboarding study are not
claimed from headless browser tests. Local acceptance uses mocked providers and
fresh, owned, loopback-only PostgreSQL with nonce/identity/restricted-role checks.

## Exact Assignment 6 file inventory

- `README.md`
- `app/api/core/route.ts`
- `components/core/Builder.tsx`
- `components/core/Dashboard.tsx`
- `components/core/ManagementForms.tsx`
- `components/core/Onboarding.tsx`
- `components/core/SiteView.tsx`
- `components/core/api.ts`
- `lib/core/business.ts`
- `lib/core/documents.ts`
- `lib/core/model.ts`
- `lib/core/onboarding.ts`
- `lib/domain/onboarding.ts`
- `scripts/branding-browser.mjs`
- `scripts/flat-fee-postgres.mjs`
- `scripts/onboarding-browser.mjs`
- `scripts/onboarding-postgres.mjs`
- `scripts/phase3-smoke.mjs`
- `scripts/phase6b/baseline.json`
- `scripts/phase6b/initialize.ts`
- `scripts/phase6b/local-verification.ts`
- `scripts/service-catalog-browser.mjs`
- `scripts/service-catalog-postgres.mjs`
- `tests/fee-migration-support.ts`
- `tests/historical-catalog-fixtures.ts`
- `tests/onboarding.test.ts`
- `tests/phase6b-initialize.test.ts`
- `tests/schema-compatibility.test.ts`
- `components/core/SetupFields.tsx`
- `components/core/WorkerDetails.tsx`
- `docs/SIMPLIFIED_WORKER_ONBOARDING.md`
- `lib/domain/declarations.ts`
- `prisma/migrations/20261127000300_worker_onboarding_v2/migration.sql`
- `scripts/worker-onboarding-postgres.mjs`


## Final local acceptance (2026-11-27)

All checks used scrubbed local configuration and mocked external providers. No
production database, Stripe object or production service was accessed.

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed; zero TypeScript errors |
| `npm run lint` | Passed; zero errors/warnings |
| `npm test` | 386 passed; zero failures, cancellations or skips |
| `npm run schema:validate` | Passed |
| `npm run build` | Passed |
| `node scripts/worker-onboarding-postgres.mjs` | PostgreSQL 17; all 10 migrations; 42 tests passed; zero failures/skips |
| `node scripts/phase3-smoke.mjs` | Passed real local HTTP application workflows with mock providers |
| `node scripts/onboarding-browser.mjs` | Passed; 24 responsive accessibility scans, zero violations, 12 screenshots |
| `node scripts/service-catalog-browser.mjs` | Passed; 20 scans, zero violations or page errors; PWA prohibited-route checks passed |
| `git diff --check` | Passed |

Browser widths: 320, 390, 768 and 1280 pixels. Actual synthetic-account browser
flows cover all three entry contexts, all three pricing types, mobile/storefront/
combined configurations, saved progress after sign-out, licensing/insurance,
weekly hours/exceptions/blocks, builder autosave, publication review, private
contact/location suppression and authorized subsequent declaration editing.
The 42 PostgreSQL tests repeat the onboarding contract through the Prisma
repository with restricted credentials. SQL probes accept all nine declaration
combinations, reject five malformed declarations/profiles and preserve historical
financial hashes. All prior migration files/checksums and catalog snapshot prefixes
remain unchanged. The fresh cluster was stopped and its owned storage removed.
Application/test source hashes remained unchanged throughout final acceptance.

Final safety review confirmed exactly the 34 paths above, no staged changes,
credential patterns or environment/generated artifacts in the inventory, no
Prisma schema/dependency changes, and normalized equivalence of the pre-existing
unstaged `scripts/http-smoke.mjs` discrepancy. Branch: `feat/jobfray-rebuild`.
HEAD/Assignment 5 checkpoint: `a6f6b3a17d11cce9622916550999add156dddaff`.
Assignment 6 remains uncommitted. Final measured free storage: 16.620 GiB;
monitoring did not reach the 2 GiB stop threshold.
