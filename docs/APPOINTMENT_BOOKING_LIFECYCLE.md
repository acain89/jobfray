# Assignment 10: Appointment booking and lifecycle completion

## Assignment 9 checkpoint
Reviewed the exact 48-path inventory and accepted source hashes, historical preservation evidence and credential/artifact safety. Created local commit `abf71740b7496a78f89c2105e658636edd6fbfd9` (`feat: implement free quotes and structured booking conversion`). The original `scripts/http-smoke.mjs` normalized-equivalent line-ending discrepancy was excluded from that commit. Its known failure and this assignment's corrections are documented separately in `docs/LEGACY_HTTP_SMOKE_ASSERTION.md`.

## Booking and scheduling
New public booking entry remains service-only: fixed or estimated service pricing, mobile/storefront fulfillment, private mobile address, server-generated availability, name/email/phone, price/fee review, existing phone correctness confirmation (not ownership verification), Turnstile/browser/capability protections and existing Checkout. Customers never create an account or complete mandatory email/SMS verification. JobFray collects only its versioned 300-cent fee; worker service prices remain informational and independently paid. No Connect, subscriptions or tax-exemption assumption.

Customer service calendars use 14 business-local dates including today, with server-side checks for duration, buffers, minimum notice, exceptions, blocked periods and DST occurrence. Legacy 30-day calendar contracts remain readable for historical modes. Quote-based conversion uses the same booking/scheduling/capacity/payment engine and retains immutable accepted quote terms. Repeated/late payments retain existing idempotency and deterministic remediation.

Direct retries reuse a live attempt when the normalized selection matches. A different selection cannot silently create another payable attempt while one is active. After expiration the previous provider session must be verified closed, or its refund verified, before a replacement hold is permitted. A unique, tenant-scoped retry chain prevents concurrent different button keys from creating multiple descendants. Cross-device retry requires possession of the original protected confirmation capability; an anonymous browser identifier or a business request capability alone cannot authorize another browser's booking. The protected capability can recover the same retry child without creating another payable attempt. Pending confirmations can resume the existing payment; expired confirmations link back to appointment selection. No quote-only payment is enabled.

## Separate operational and financial lifecycles
Existing request/payment/refund states and immutable financial rows are retained. New service snapshots record disclosure version `jf-appointments-v1-2026-11-28`; historical `jf-booking-v3-2026-11-27` receipts retain their original disclosure text. The pricing/amount policy stays v3 and is never recalculated. Checkout receives the recorded disclosure marker, including when resuming an older pending attempt. Operational service lifecycle is stored as a typed `APPOINTMENT` aggregate with append-only, versioned private event history.

- Awaiting payment: existing PENDING_PAYMENT request/HELD allocation. Not a confirmation.
- Confirmed: only existing verified payment acceptance; original confirmedAt remains immutable. A legacy record without a lifecycle aggregate is projected from its original facts.
- Completed: worker-authorized, only at/after current appointment end. No payment or refund mutation.
- Customer cancelled: protected confirmation capability required; release current capacity atomically, preserve paid fee by default, notify worker/customer. Existing legal/provider/admin exceptions remain available.
- Worker cancelled: owner authorization required; release capacity and queue one refund of the recorded settled booking fee. It remains refund-pending until the existing worker validates provider completion.
- Expired: existing hold-expiration reconciliation; never a confirmed appointment. A late successful payment cannot claim capacity promised elsewhere; preserve evidence and queue existing remediation.
- No-show reported: protected confirmed-booking capability, after appointment start, one immutable claim with private supporting statement. Does not authorize a refund or automatically cancel the booking. A worker's completion flag cannot prevent an eligible customer report.
- No-show verified: verified administrator allowlist, documented review evidence and explicit approval. Release capacity and queue the recorded booking-fee refund. Rejection restores the prior confirmed/completed operational state while preserving the original claim and review history.
- Refund pending/refunded/failed: separate existing financial projection; only actual provider confirmation marks REFUNDED. Simulated refunds do not claim actual completion.

CONFIRMED can transition to completed, either cancellation or no-show reported; an agreed reschedule remains CONFIRMED with a new history version. COMPLETED may still transition to a no-show report. A pending report can be approved or rejected to its prior state; ordinary worker changes pause for administrative resolution. Terminal cancelled/verified-no-show states cannot be reopened through normal controls. No-show review is available through a private, paginated admin queue. Reports are not automatically verified. One claim is retained per booking; legal/admin exception routes remain available. Original confirmed-booking and completion evidence is preserved for future verified-review design; no review submission interface is introduced.

## Worker-controlled rescheduling
Only a confirmed service appointment may be rescheduled. Require current version, explicit customer-agreement attestation, recorded agreement timestamp and private evidence/reference. This records the worker's attestation; it is not independent customer-identity verification. Preserve service price, fulfillment and private service address; revalidate current geographic eligibility, resource ownership, operating windows, original duration/buffers, notice and 14-day boundaries.

Under the existing tenant advisory lock/Serializable transaction, check replacement capacity against both original and replacement records, release the old reservation and insert the new one atomically. Failed validation/contention preserves the original appointment. No new request, Checkout, service charge or booking fee is created. The original request, allocation times and accepted quote/financial snapshot are never rewritten. Owner/customer views and calendar export project the current accepted replacement while retaining original appointment facts. Notifications include the updated business-local time; customers reopen their protected confirmation for current details.

## Schema and database guarantees
Additive migration `20261128000200_appointment_lifecycle` creates `JfAppointmentSlot` and two additive Prisma relation fields. This is necessary because original `JfAllocation` times are immutable and its existing per-request/resource uniqueness must remain intact. No old table, column, enum, index or applied migration is dropped or relaxed.

The new table has tenant-composite request/resource foreign keys, positive single-appointment units, timestamp/document projections, immutable allocation facts and at most one active replacement per request. Deferred validation requires a scoped confirmed appointment and release of its original allocation. Current capacity reads and resource-capacity reductions include both tables, with relevant active/time predicates. Lifecycle SQL checks enforce append-only history, terminal states, original request facts and claim-evidence preservation. A unique expression index prevents duplicate direct-retry descendants. Restricted production application grants are SELECT/INSERT/UPDATE, without deletion of replacement history.

The acceptance catalog appends only migration twelve and its boundary, retaining all eleven committed migration checksums and twelve prior catalog boundaries. Prisma schema checksum is updated only after a zero-drift comparison against the fresh migrated database. The historical eight-migration seed facade explicitly returns no replacement slots because that table did not exist at that historical boundary; current runtime never uses this facade or catches missing tables.

## Privacy, notifications and confirmation
Before verified payment, workers receive no direct-booking customer contacts; free-quote projections remain redacted. Opening another protected confirmation link in the same page replaces the displayed record, clears the fragment after successful exchange and ignores stale responses. Confirmation capability remains cryptographically unguessable and request scoped, independent of anonymous browser identity and worker sessions. Confirmed views show business/service, business-local current time, fixed/range price, accepted quote terms, recorded fee/payment/refund state, reference, applicable location and authorized contacts. Customer and worker emails are queued durably; existing worker push remains optional. Reschedule/cancellation/report updates are durable and idempotent. Notification failure never rolls back or duplicates the financial booking.

Customer cancellation and no-show controls do not depend on worker blocks or opening new Checkout. Calendar export uses current agreed times; cancelled/verified-no-show records do not produce an active event. Calendar updates require the customer to re-export/import; no external calendar synchronization is claimed. Exact private addresses, raw proof tokens and private statements are not included in public metadata or unauthenticated APIs.

## Legacy smoke correction
See the separate correction report. The approved service-only architecture replaces the obsolete distinct How It Works page expectation, removed website-path expectation, retired commerce filters and public tiered fee assumptions with explicit exact redirect/security checks, active fulfillment options, flat-$3/free-quote disclosures and negative assertions against retired choices. Historical fee tiers remain tested in historical readers and PostgreSQL preservation acceptance. Original ingress, forged-header, security-header, legal/navigation, health and indexing checks are retained. Working-copy newline convention is preserved without unrelated formatting.

## Validation and release boundaries
Validation results and exact inventory are recorded below after final acceptance. Tests use synthetic contacts, local mocks, blocked external networking and independently provisioned nonce-bound disposable PostgreSQL only. No real charges/refunds, production data, provider configuration, infrastructure, environment values or release gates are changed. Full external Stripe refund/dispute reconciliation remains the dedicated hardening assignment. Provider/device delivery, legal/tax policy review, existing closed-quote PII retention and image-contact moderation remain release prerequisites. Maintenance, public Checkout and indexing restrictions remain intact.

## Exact changed-file inventory

- `app/admin/page.tsx`
- `app/api/calendar/route.ts`
- `app/api/core/route.ts`
- `app/request/[slug]/[offeringId]/page.tsx`
- `app/terms/page.tsx`
- `components/core/Confirmation.tsx`
- `components/core/Dashboard.tsx`
- `components/core/QuotePage.tsx`
- `components/core/RequestForm.tsx`
- `lib/core/booking.ts`
- `lib/core/business.ts`
- `lib/core/documents.ts`
- `lib/core/model.ts`
- `lib/core/prisma-repository.ts`
- `lib/core/providers.ts`
- `lib/core/quotes.ts`
- `lib/core/refund-authorization.ts`
- `lib/core/repository.ts`
- `lib/core/time.ts`
- `lib/domain/scheduling.ts`
- `lib/integrations/email.ts`
- `lib/integrations/stripe.ts`
- `prisma/schema.prisma`
- `scripts/flat-fee-postgres.mjs`
- `scripts/http-smoke.mjs`
- `scripts/phase3-smoke.mjs`
- `scripts/phase6b/baseline.json`
- `scripts/phase6b/initialize.ts`
- `scripts/phase6b/local-verification.ts`
- `scripts/service-catalog-browser.mjs`
- `scripts/service-catalog-postgres.mjs`
- `scripts/worker-onboarding-postgres.mjs`
- `tests/core.test.ts`
- `tests/fee-migration-support.ts`
- `tests/phase6b-initialize.test.ts`
- `tests/schema-compatibility.test.ts`
- `components/core/AppointmentControls.tsx`
- `components/core/NoShowReview.tsx`
- `components/core/ResumeCheckout.tsx`
- `docs/APPOINTMENT_BOOKING_LIFECYCLE.md`
- `docs/LEGACY_HTTP_SMOKE_ASSERTION.md`
- `lib/core/appointment-capacity.ts`
- `lib/core/appointments.ts`
- `lib/domain/appointments.ts`
- `prisma/migrations/20261128000200_appointment_lifecycle/migration.sql`
- `scripts/appointments-browser.mjs`
- `tests/appointment-fixtures.ts`
- `tests/appointments.test.ts`

## Final acceptance results
- TypeScript: full `tsc --noEmit`, zero errors, exit 0. Final client-link handler was checked again after its browser regression was added.
- ESLint: full `eslint . --max-warnings=0`, zero errors/warnings, exit 0; final Confirmation/browser test changes also passed a targeted zero-warning rerun.
- Complete TypeScript regressions: 411 passed, zero failures/cancellations/skips. All prior 394 definitions remain; 17 lifecycle definitions were added. Explicit financial/concurrency assertions remain active with bounded test-file concurrency.
- PWA regressions: 38 passed, zero failures/skips. Total unique local regression cases: 449.
- Prisma validation: passed using a non-listening dummy loopback URL. No application database was consulted.
- Fresh PostgreSQL 17: 17 appointment cases, 9 historical fee/refund cases and 11 service-catalog cases passed with zero failures/skips. All 12 migrations applied. Prisma schema comparison reported an empty migration. Independent cluster identity, nonce, restricted role and ownership cleanup verified. All temporary clusters stopped and their owned storage was removed.
- Historical migration acceptance preserved all 11 prior checksums and 12 prior catalog boundaries, plus original financial row hashes. Existing positive/negative fee, service, declaration and immutable-table SQL probes passed.
- New SQL probes rejected lifecycle-history replacement/deletion, allocation-time mutation and duplicate active replacement slots. Cross-device direct retries require the original confirmation capability, reuse one child hold and reject both original/different browsers without that capability.
- Mocked payment/refund tests verify exact 300-cent booking, late-success remediation without overbooking, duplicate webhook protection, canonical refund identity, pending-provider projection and provider-confirmed completion without duplicate refund creation.
- Production webpack build: passed with isolated synthetic sandbox settings and blocked external/provider networking. No dependencies changed.
- Corrected legacy HTTP smoke: passed exact compatibility redirects, canonical metadata, ingress/spoofing resistance, public navigation, current disclosures, absence of retired filters, health, legal pages, indexing and negative removed-route checks.
- Current application HTTP acceptance: passed registration/verification/login, CSRF rejection, onboarding, service-only creation/publication/discovery, QR, protected media, idempotent mocked booking/payment/confirmation/calendar and direct API rejection of retired appointment modes.
- Appointment browser: actual local fixed storefront and estimated mobile forms, pre-confirmation privacy, 14-day bounds, protected payment confirmations, documented rescheduling, unchanged snapshot/fee, updated ICS, customer cancellation, worker refund-pending state and same-page switching between two scoped confirmation links. 24 responsive/WCAG A/AA scans at 320/390/768/1280, zero violations/page errors.
- Existing quote browser: free submission/structured response/protected capability/300-cent conversion, 16 scans, zero violations/page errors. Existing catalog browser: 20 scans, zero violations/page errors. These are mocked/local results, not real Stripe, email, push or geocoding delivery claims.
- Git diff validation passed; no credentials, environment files, dependency/lockfile changes or generated artifacts are included. No application source changed after final build/browser acceptance. The final client-link regression and loader were additionally rechecked; all other frozen source hashes stayed unchanged. Final hashes and sanitized logs are under ignored `artifacts/appointments-10/`.

## Final review status and limitations
Assignment 10 remains uncommitted and unstaged: 48 paths (36 modified, 12 new). Branch `feat/jobfray-rebuild`; HEAD/checkpoint `abf71740b7496a78f89c2105e658636edd6fbfd9`. No pushes, deployment, production database access, live provider operations, environment changes or RF/RFL modifications occurred.

There are no outstanding local validation failures. The additive migration and implementation require owner review before production application. Comprehensive external Stripe refund/dispute reconciliation remains deliberately deferred. Ambiguous historical payment identity, missing original scheduling facts or changed resource assignments fail closed for administrative review. Customer agreement is a recorded worker attestation; no independent customer identity verification is claimed. No-show approval requires manual administrator evidence review. Calendar synchronization is manual export/import. Existing legal/tax review, closed-quote/evidence retention procedures and image-contact moderation requirements remain; this assignment does not assert production activation readiness or repeat live-provider acceptance.

Final free storage: 16.089 GiB; monitored validation remained above the 2 GiB stop threshold.
