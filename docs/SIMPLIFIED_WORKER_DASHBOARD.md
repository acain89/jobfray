# Assignment 12 - Simplified worker dashboard

## Checkpoint and scope

Assignment 11 checkpoint: `62b0046f3f917d489f1d6c40edd5263ac9d68c3d` (`feat: finalize local service discovery`). Its exact 19-path inventory and accepted SHA-256 evidence were reviewed before staging. No Assignment 12 implementation is committed.

Branch: `feat/jobfray-rebuild`. HTTP smoke retains its existing CRLF working-copy convention; there is no Assignment 12 change to that file. No dependency, environment, Prisma schema, old migration, financial calculation, authentication policy or tenant authorization change.

## Worker experience

Six primary sections: Upcoming Jobs, Quote Requests, Job History, Edit Website, Business Settings and Share Website. View My Website, Notifications, account/password and logout are secondary. Existing incomplete onboarding/resume, publication readiness and suspended-site restrictions remain authoritative.

- Upcoming jobs contain paid confirmed appointments (including in-progress appointments), in chronological order. Pending or abandoned Checkout is excluded. Counts are tenant-scoped SQL aggregates across the complete eligible set, independent of the visible page. Unanswered quote counts exclude expired requests.
- Existing authorized customer contacts, immutable service/quote snapshots and lifecycle controls are reused. Appointment state and booking-fee refund state are shown separately. Historical Rental/Reservation appointments remain readable and operational; no retired offering creation is restored.
- History uses 20-row keyset pages with deterministic appointment-time/ID ordering. Search, service, status and date filters run server-side. Date filters use each appointment's recorded business-local time zone, including after a business changes time zone. Cursors are bound to business and filter criteria.
- Quotes are filtered before pagination into new, responded, declined/expired and converted groups. Existing fixed/range structured responses, private photos, block/report controls and expiration rules are unchanged. No free-text worker response or premature contact disclosure is introduced.
- The existing constrained builder retains live preview, autosave, draft flushing and publication validation. Navigation awaits draft flush and metadata refresh; failed navigation preserves the current editor. The website opens separately so viewing it does not discard editor changes.
- Settings reuse profile, declaration, offering, resource, customer-blocking and publication forms. Existing resource-capacity guards, immutable appointment facts and declaration confirmation timestamps remain in place.
- Sharing uses the existing canonical URL helper, copy/native sharing and business QR endpoint. Only published sites are offered for sharing. Local sandbox links intentionally remain local.
- Expired API sessions clear dashboard customer data and require sign-in. Failed operations display errors rather than success. Initial loading does not present a false empty history/review state.

## Verified-booking reviews

`lib/domain/reviews.ts` is the strict typed stored/input contract. `lib/core/reviews.ts` enforces confirmed SERVICE appointment, completed lifecycle state, past end time and matching immutable USD payment evidence for the recorded booking fee. No service payment, account creation or extra fee is involved.

A private confirmation-cookie capability must match the specific booking. A server-issued 32-byte random review capability is hashed in existing token storage, scoped by request and review purpose, expires after 30 minutes and is consumed on submission. It grants no booking or worker-session authority. Access and submission are rate limited. Reopening an eligible confirmation obtains a new short-lived capability. Existing token expiry/cleanup infrastructure is reused; raw capabilities and customer contact details are not public review fields.

One operation per appointment stores rating (integer 1-5), optional public text (500 characters), original creation time, visibility, version and append-only moderation history. Concurrent identical retries are idempotent; different second reviews are rejected. Contact, link, HTML and known private-address checks apply to review text, with defensive public-read redaction. Workers can read/report their own reviews but cannot edit/delete them. A negative rating has the same eligibility and persistence protections as a positive rating.

Verified allowlisted administrators can hide/restore visibility with evidence and optimistic version checks. Original rating/text and booking scope remain immutable. Each moderation transition requires its corresponding immutable audit record. Reports use predefined reasons and preserve original evidence. Worker/customer responses omit private moderation reasons; admin reports and review lists are paginated.

Public websites display genuine visible average/count and up to three written reviews, separately labelled from worker-provided testimonials. Discovery adds one bounded, batched aggregate query for the current result page (at most 20 businesses), without exposing request/customer identifiers. The existing synthetic discovery acceptance query budget changes from four to five for this deliberate query; no production performance claim is made.

### Moderation and retention requirements

Administrators must review reports against evidence, apply a documented consistent moderation policy and record reasons. Reporting does not automatically hide reviews or suspend customers. No payment-based removal facility exists. Reviews/reports/moderation audit evidence have no automatic deletion path; retention and legally required privacy removal must be approved operationally before release and must preserve financial records. Capability tokens expire independently. Text checks are deterministic safeguards, not comprehensive abuse/image screening. A verified booking proves matching payment and recorded worker completion, not independent proof of service quality or independently verified customer contact identity.

## Persistence and migration

Additive migration `20261128000300_verified_booking_reviews` is migration 13. Existing generic operation, token and audit tables are reused: no Prisma model/schema or financial table alteration. The migration adds a unique review-per-request index, public-review/history/quote indexes, and a trigger preventing review/report deletion or immutable-content/scope changes. New review insertion independently checks scoped paid completed appointment evidence. Moderation requires append-only history and matching audit evidence. Existing-row upsert probes are allowed to reach the UPDATE trigger, where immutable checks remain enforced.

The disposable migration harnesses and acceptance baseline append this boundary while preserving the checksums and catalog prefixes of all twelve historical migrations. No previously applied migration is modified. Apply this new migration only as part of a separately authorized future deployment.

## Notifications and PWA

Existing durable outbox, email, push providers, worker lifecycle notifications and service worker remain in use. Permission state is shown explicitly (default/granted/denied/unsupported); enrollment remains user initiated. Missing VAPID configuration or denied permission does not prevent dashboard access. No SMS, new notification business logic, private offline cache or mutation queue is added. The approved Install App allowlist and standalone hiding are unchanged.

Real-device email/Web Push delivery, Android/iOS installation, deployed database acceptance and production behavior have not been claimed. They require a later authorized deployed-device acceptance; no live provider requests are part of this assignment.

## Validation evidence

- TypeScript and strict ESLint: zero errors/warnings.
- Full TypeScript regression suite: 443 passed, 0 failed, 0 skipped (429 existing plus 14 new).
- Fresh isolated PostgreSQL: 13 migrations; 14 dashboard/review cases passed, 0 failed/skipped. Historical financial hashes and twelve migration/catalog boundaries preserved; direct unpaid SQL review insertion rejected. Owned disposable cluster stopped and temporary storage removed.
- Prisma schema validation: passed; schema unchanged.
- Production build: passed.
- Current/legacy HTTP smoke and application HTTP smoke: passed with synthetic sandbox data and blocked providers.
- Existing PWA Node suite: 38 passed, no failures/skips. Local Chromium PWA acceptance passed with no manifest, installability, console or responsive errors.
- Dashboard browser: all six sections, authoritative counts, structured quote response, existing editor autosave/mobile preview, protected completed-booking review, negative rating, hide/restore moderation, public genuine review, denied notification status, standalone navigation and expired-session private-data clearing passed. Thirty-six responsive/WCAG scans passed with zero violations/page errors. Final-source SHA-256 evidence: see ignored `artifacts/dashboard-12/` and final report. Browser fixture uses a separate nonce-owned file sandbox and synthetic mocked payments. Only that isolated server has a test clock; production runtime has no clock override. The fixture preserves physical stale-lock age for its nonce-owned sandbox lock while time is advanced; wall time is restored for public-page checks. No production filesystem or clock protection is altered. No existing preview records are used or changed.

### Commands and artifacts

| Command | Result |
| --- | --- |
| `npm run typecheck` | Passed, zero errors |
| `npm run lint` | Passed, zero errors/warnings |
| `npm test` | 443 passed, zero failures/skips |
| `npm run schema:validate` (dummy loopback URL; no connection) | Passed |
| `npm run build` | Passed |
| `node scripts/worker-onboarding-postgres.mjs --dashboard` | 14 passed; fresh disposable PostgreSQL removed |
| `node scripts/http-smoke.mjs` | Passed |
| `node scripts/phase3-smoke.mjs` | Passed |
| `node --test tests/pwa-installation.test.mjs` | 38 passed, zero failures/skips |
| `node scripts/pwa-browser.mjs` | Chromium eligibility, route visibility, standalone and offline safety passed |
| `node scripts/worker-dashboard-browser.mjs` | Passed: 36 responsive/WCAG scans, zero violations/page errors |
| `git diff --check` | Passed |

Dashboard screenshots: `artifacts/dashboard-12/browser/dashboard-390.png` and `dashboard-1280.png`. They show actual local rendered screens with synthetic records. Device widths checked: 320, 390, 768 and 1280 pixels. Automated WCAG A/AA scans supplement keyboard/browser interactions; they do not establish complete manual WCAG conformance or physical-device acceptance.

## Exact changed-file inventory

- `app/admin/page.tsx`
- `app/api/core/route.ts`
- `app/find/page.tsx`
- `app/globals.css`
- `components/core/BookingReview.tsx`
- `components/core/Confirmation.tsx`
- `components/core/Dashboard.tsx`
- `components/core/PushControls.tsx`
- `components/core/QuoteDashboard.tsx`
- `components/core/ReviewModeration.tsx`
- `components/core/SiteView.tsx`
- `components/core/WorkerJobs.tsx`
- `components/core/WorkerReviews.tsx`
- `components/core/api.ts`
- `docs/SIMPLIFIED_WORKER_DASHBOARD.md`
- `lib/core/business.ts`
- `lib/core/discovery-contract.ts`
- `lib/core/discovery.ts`
- `lib/core/documents.ts`
- `lib/core/prisma-repository.ts`
- `lib/core/quotes.ts`
- `lib/core/repository.ts`
- `lib/core/review-summary.ts`
- `lib/core/reviews.ts`
- `lib/core/worker-dashboard.ts`
- `lib/domain/reviews.ts`
- `prisma/migrations/20261128000300_verified_booking_reviews/migration.sql`
- `scripts/dashboard-acceptance-clock.mjs`
- `scripts/flat-fee-postgres.mjs`
- `scripts/phase6b/baseline.json`
- `scripts/phase6b/initialize.ts`
- `scripts/phase6b/local-verification.ts`
- `scripts/service-catalog-postgres.mjs`
- `scripts/worker-dashboard-browser.mjs`
- `scripts/worker-onboarding-postgres.mjs`
- `tests/discovery-performance.ts`
- `tests/phase6b-initialize.test.ts`
- `tests/pwa-installation.test.mjs`
- `tests/schema-compatibility.test.ts`
- `tests/worker-dashboard.test.ts`
