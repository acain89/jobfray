# Systems check and eight targeted corrections

Review date: December 3, 2026. Baseline: `6a79747aa847b32ee97aa35c06fde86832b6e129`.

## Evidence boundaries

All account creation, onboarding, booking, quote, upload, and PostgreSQL acceptance operations used isolated synthetic local fixtures. External transports were denied or mocked in those fixtures. No owner draft, production account, financial record, or appointment was modified. The original photograph was read locally only; it was not copied, uploaded, or committed.

Authorized protected Render and production database access were unavailable. No production logs, account inventory, provider secrets, recovery backup, or deployment was available. Public read-only requests are explicitly distinguished from local tests below.

## Correction status

| Item | Result |
| --- | --- |
| 1. Systems check | Local validation and read-only public checks completed as recorded below; protected production operations remain unverified. |
| 2. Logo upload security failure | Corrected anonymous CSRF continuity and refreshed CSRF before every image attempt. Exact production request attribution remains blocked by logs/access. |
| 3. Service blocks | Restored optional descriptions in onboarding, editing, persistence, preview, and public DTOs, with existing public-contact/privacy validation. Estimated ranges use a concise label; service cards contain no redundant booking-fee or payment explanations. Existing classes and styling are unchanged. |
| 4. Before you continue | Removed repeated free-quote/total explanations. Retained separate fee, applicable-law cancellation/refund information, and Terms link at the booking stage. |
| 5. Rolling calendar paragraph | Removed without altering calendar, schedule, capacity, or styling. |
| 6. Temporary payment wording | Removed ordinary release-status paragraphs. Disabled Checkout still cannot initiate payment. Server release gates remain unchanged. |
| 7. Upcoming Jobs | Removed only the requested sentence; counts, eligibility, and layout remain unchanged. |
| 8. Cleanup and verification | Prepared read-only inventory and gated recovery/deletion runbook; no deletions. Implemented scanner-safe automatic verification, authenticated cross-browser completion, distinct recovery states, resend, and prominent email action. Production cleanup and the father's exact historical failure remain blocked by protected access. |

## Logo security findings

The exact reported sentence is emitted by `TurnstileVerifier`, not OCR. The owner-logo media endpoint itself enforces authentication, ownership, CSRF, image validation, and screening; it does not consume Turnstile tokens. Without the owner's failed request or protected logs, these source findings cannot establish which production operation produced that message.

A concrete security-state defect was reproduced during browser acceptance: unsigned `session` GETs generated a different CSRF secret on every refresh. Independent upload/form initialization could therefore invalidate cached client security state. A valid existing anonymous secret is now retained; authenticated sessions still use their own stored secret. Every image attempt refreshes session state before upload. No origin, authentication, ownership, CSRF, rate-limit, image, or screening check was removed.

Separate finding, outside the logo-upload correction: worker-subdomain quote challenges can be rejected because the current Turnstile verifier expects the main hostname. The verifier remains strict; this unrelated defect was reported without changing customer Turnstile behavior or host contracts. Customer-token aging during long forms also remains an area requiring production request evidence. No quote/booking security refactor is included.

The authorized original photograph was rejected three times for insufficient clarity. Each rejection was immediately followed by a successful legitimate synthetic logo. Original-image processing took approximately 11�15 seconds on this local machine; sampled process peak across the six attempts was 236 MiB. This is neither a production Render measurement nor reliable recognition of the handwriting. The photograph was not labeled confidently prohibited. No OCR dependency, model, infrastructure, or screening bypass was introduced. Production Turnstile/OCR timing and Render headroom require protected production diagnostics.

## Email-verification findings

Existing verification tokens expire after 60 minutes. Duplicate registration supersedes previous credentials/tokens; used links cannot be replayed. The father's delivery times, resend history, actual link, and production logs were unavailable, so expiry, supersession, consumption, delivery, or navigation cannot be singled out as the historical cause.

The new email presents one prominent action: **Click here to verify your email for JobFray**. GET requests never consume tokens. The browser removes the token fragment and performs a CSRF-protected POST. Automatic completion additionally requires the original registration browser's secret binding. Another browser, including a scanner executing JavaScript, must prove the account password before consuming the token. Verification and session issuance are atomic and resume `/dashboard`, which continues existing onboarding. Replays cannot issue an unauthenticated session.

Resending preserves credentials and onboarding, revokes earlier unused verification tokens, retains the original browser binding, rate-limits every requested email equally, and returns the same message for unknown, verified, and eligible accounts. Historical unbound tokens require authenticated completion. Invalid, expired, superseded, and already-verified links have distinct messages and appropriate resend/sign-in recovery. No account-specific verification status is disclosed based solely on an email address.

## Production account cleanup

Actual Bob's Burgers account/business IDs: **unavailable**. Other account IDs, administrator identities, dependencies, and protected obligations: **unavailable**. Proposed deletions: **none identified**. Approved/executed deletions: **zero**. Verified fresh production recovery backup: **not available**.

See `operations/PRODUCTION_ACCOUNT_CLEANUP.md` and `../scripts/production-account-inventory.sql`. The SQL is read-only and inventories candidate owner/business IDs, dependent records, foreign keys, and table coverage. It does not assume a name match is sufficient ownership identification. The procedure requires an exact-ID preservation/deletion manifest, administrator/system/legacy identity review, protected financial/audit/appointment dependency review, fresh backup, disposable restore verification, and final owner confirmation before any transactional cleanup. No blanket reset, cascade, truncate, migration reset, or retention bypass is authorized.

## Checkout status

Read-only production `/quote` HTML exposed `checkout:false`; Checkout is currently disabled. No payment or Stripe configuration was changed, no transactions were made, and no activation is claimed.

The unchanged code requires `JOBFRAY_CHECKOUT_ENABLED=1`, provider operations and provider-release verification, authorized production providers, verified persistence/database release, confirmation/customer signing configuration, real Turnstile, and provider acceptance. The specific missing production gate(s), Stripe activation readiness, webhook health, and financial-worker configuration cannot be identified without protected access. Removed status copy does not relax these gates or represent an unpaid request as confirmed.

## Systems-check classification

| System | Classification and evidence |
| --- | --- |
| Public HTTP health/security | **Verified operational for the tested requests only:** `/api/health` 200, status `ok`, private/no-store, noindex/nofollow. This shallow endpoint does not prove database/provider health. |
| Public readiness | **Verified operational for the tested request:** `/api/ready` 200, `ready:true`, private/no-store, noindex/nofollow. The current implementation validates configuration/provider release gates and a basic database query; it does not make live provider calls or prove full integrity. |
| Public session bootstrap | **Verified operational for the tested request:** 200, application available, sandbox false, bot security configured. No account authentication or provider transaction was attempted. |
| Registration, authentication, recovery, verification | **Locally validated; not production-verified.** Password/rate-limit/enumeration/replay tests, synthetic browser flow, and PostgreSQL verification acceptance. Actual email delivery and father's incident are **blocked by unavailable access**. |
| Six onboarding steps, autosave, draft recovery | **Locally validated; not production-verified.** Isolated new-business and existing synthetic draft acceptance; owner's draft untouched. |
| Geography, discovery, geographic privacy | **Locally validated; not production-verified.** Public-geography, tenant, exact-address eligibility, and privacy regressions; real geocoder account/quotas unavailable. |
| Builder, customization, logos | **Locally validated; not production-verified.** Shared rendering, optional descriptions, preview/public parity, upload retry, image protections, and OCR fixtures. Handwritten recognition remains limited as stated above. |
| Publication, address lock, canonical routing | **Locally validated; not production-verified.** Existing server routing and immutability tests; no production publish/unpublish performed. |
| Worker-subdomain quote Turnstile contract | **Defective in the current source contract; exact production incident not verified:** worker-host quote proofs can fail the main-host expectation. Unchanged because it is outside the authorized logo correction; requires separate approval. |
| Quotes and worker responses | **Locally validated; not production-verified.** Secure photo bounds, persisted submissions, notification outbox, response/conversion, geography, and tenant isolation; real customer email transport unavailable. |
| Hours, service durations, capacity, booking | **Locally validated; not production-verified.** Whole-duration business-hours, irregular schedules, overlapping allocations/holds, concurrency, cancellation/expiry, and immutable financial regression coverage. |
| Checkout | **Intentionally disabled in observed production rendering.** Local fee/snapshot/payment/reconciliation tests use mocks/disposable PostgreSQL; no live financial acceptance claimed. |
| Worker dashboard | **Locally validated; not production-verified.** Existing layout and functionality retained except the explicitly removed sentence and restored service-description control. |
| Email/push delivery and subscriptions | **Locally validated contracts/outbox; production blocked.** No real delivery, credential, subscription endpoint, or worker execution health verified. |
| PWA/service worker | **Locally validated.** Unit and Chromium installability/offline/private-cache checks; native events/iOS/standalone modes are simulations, not physical-device installation. |
| Administration, scheduled workers, reconciliation | **Locally validated authorization/state-machine contracts; production blocked.** Protected operations/logs, scheduler invocation, queue backlog, provider reconciliation, and administrator inventory unavailable. |
| Database/schema/history | **Locally validated on disposable PostgreSQL.** Existing migrations/catalog checks, immutable-history probes, and schema drift checks; public readiness passed a basic database query; production integrity/backups not inspected. |
| Provider integrations | **Locally validated adapters/configuration guards with mocked transport; production blocked.** Public readiness passed the configured release checks. No claim of Stripe, Resend, Geocodio, Cloudinary, VAPID, Turnstile, or scheduler end-to-end health. |
| Resource consumption | **Local measurements only.** OCR measurements above; production process/container memory, CPU, concurrency, and latency unavailable. |

The quote-subdomain Turnstile hostname defect is outside the authorized corrections and remains unchanged. No unrelated application defect was corrected. Test-run setup failures and any genuine remaining suite failures are recorded below rather than hidden as production findings.

## Schema and scope

No schema or historical migration change, additive migration, production DDL, financial gate, provider configuration, retention setting, CSS, palette, typography, or RF/RFL change. Verification metadata reuses the existing token JSON context. Existing unbound verification tokens retain an authenticated completion path. Complete changed-file inventory and final validation results follow.

## Exact changed-file inventory

| File | Authorized item(s) and purpose |
| --- | --- |
| `app/api/core/route.ts` | 2, 8: stable anonymous CSRF, scanner-safe verification/resend, and authenticated continuation. |
| `app/verify-email/page.tsx` | 8: verification entry point. |
| `components/core/AuthForm.tsx` | 8: remove obsolete second-verification/sign-in instruction. |
| `components/core/EmailVerification.tsx` | 8: automatic verification, authenticated fallback, and recovery forms. |
| `components/core/ManagementForms.tsx` | 3: optional service-description editing. |
| `components/core/QuotePage.tsx` | 6: removal of release-status paragraph. |
| `components/core/QuoteRequestForm.tsx` | 2, 6: fresh proof and removal of release-status paragraph. |
| `components/core/RequestForm.tsx` | 4, 5, 6: concise required disclosure, no rolling paragraph/status copy, disabled-payment safeguards. |
| `components/core/SetupFields.tsx` | 3: optional service-description input. |
| `components/core/SiteView.tsx` | 3: optional safe description and concise estimated price. |
| `components/core/WorkerJobs.tsx` | 7: exact requested sentence removal. |
| `components/core/api.ts` | 2: refresh session security state for each image attempt. |
| `lib/core/business.ts` | 3: optional description editing/public projection with privacy validation. |
| `lib/core/email-verification.ts` | 8: atomic scanner-safe verification and session issuance. |
| `lib/core/onboarding.ts` | 3: persist edited optional descriptions. |
| `lib/core/public-errors.ts` | 6: concise unavailability errors without release terminology. |
| `lib/core/security.ts` | 8: token browser binding, compatible consumption, safe resend, and password proof without orphan sessions. |
| `lib/domain/onboarding.ts` | 3: public-text validation of optional service descriptions. |
| `lib/integrations/email.ts` | 8: prominent verification-email action. |
| `scripts/eight-corrections-browser.mjs` | 1, 3: existing isolated browser regression includes optional description, concise estimated range, and absence of redundant card text. |
| `scripts/four-corrections-browser.mjs` | 1, 2: existing synthetic browser test also verifies legitimate logo recovery with stale CSRF after rejection. |
| `scripts/production-account-inventory.sql` | 8: read-only, schema-aligned account/dependency inventory. |
| `scripts/systems-verification-browser.mjs` | 1, 2, 8: isolated browser/security/accessibility evidence. |
| `scripts/worker-onboarding-postgres.mjs` | 1, 8: existing disposable harness gains verification suite and read-only inventory validation. |
| `tests/email-verification-flow.test.ts` | 8: scanner, replay, expiry, supersession, resend, concurrency, historical compatibility, and account isolation. |
| `tests/public-experience.test.ts` | 4: update obsolete wording assertion to retained cancellation disclosure. |
| `tests/upload-security-freshness.test.ts` | 2: fresh CSRF retry following a failed logo upload. |
| `docs/operations/PRODUCTION_ACCOUNT_CLEANUP.md` | 8: exact-inventory, backup/restore, approval, and transactional-cleanup prerequisites. |
| `docs/SYSTEMS_CHECK_EIGHT_CORRECTIONS.md` | 1�8: implementation, evidence, limits, inventory, and scope report. |

## Validation evidence

- Prisma validation passed using a placeholder local URL; it did not connect to production.
- Disposable PostgreSQL: onboarding **57/57**, website **13/13**, appointments **20/20**, free quotes **20/20**, financial hardening **20/20**, and email verification **7/7**. Historical migration/catalog boundaries, immutable rows, and schema alignment were checked by the existing harness. The read-only account-inventory SQL executed successfully in the disposable verification database.
- PWA unit regressions **38/38**. Existing Chromium PWA acceptance passed: manifest/worker behavior, responsive installation dialog, focus, offline behavior, and private-page caching exclusions. Native installation events and iOS/standalone checks remain simulated.
- Existing isolated HTTP acceptance and application smoke passed, including CSRF rejection, synthetic registration/authentication/onboarding/publication, QR, media, privacy, idempotent mock payment/confirmation/calendar, and quote-payment rejection. No live financial/provider operation was performed.
- Isolated browser acceptance passed for optional public description, concise estimated range, preview/public rendering, 2�7 calendar at 320/390/768 widths, whole-duration hours and actual capacity, photo-required persisted quote success, preview zero mutations, logo replacement/removal, and marketplace/header fallback. Six-step new-business onboarding and draft resume passed with no required description or slogan. Existing fulfillment/address-lock/dashboard checks passed, including stale-CSRF recovery from rejected to legitimate logo.
- Accessibility: **17 tested view/width combinations**, zero axe violations; zero recorded browser page errors across verification, website, onboarding, and dashboard/fulfillment suites. This is focused automated coverage, not a universal accessibility certification.
- Original local photograph: three clarity rejections followed by three legitimate-logo successes; no upload, copy, or commit of the original.

Earlier runs exposed and corrected the anonymous-CSRF rotation defect, a TypeScript narrowing error, and an obsolete wording assertion. Test-environment incidents included a disposable PostgreSQL startup connection failure (appointment rerun passed), an initial local HTTP startup connection refusal (rerun passed), a Windows temporary-directory lock after website tests passed (ownership-checked cleanup completed), and a five-second browser selection polling timeout under concurrent test load (isolated rerun passed). These are recorded rather than represented as production application defects.

Local evidence and screenshots are under `artifacts/systems-eight`, `artifacts/eight/browser`, `artifacts/eight/onboarding`, and `artifacts/four/browser` (ignored by Git). Representative screenshots: `artifacts/eight/browser/approved-body-390.png`, `artifacts/eight/browser/appointments-390.png`, `artifacts/systems-eight/browser/verification-recovery-390.png`, and `artifacts/four/browser/dashboard-website-address.png`.

Final application validation: **581/581 tests passed** on the strictly scoped patch; production build, strict ESLint (`--max-warnings=0`), and standalone TypeScript passed. Prisma validation passed. There are no schema changes or new dependencies.

## Final scope audit

The complete tracked and added diff was inspected, and all **29 files** match the authorized-item inventory above. The separate customer Turnstile hostname/token work was excluded during scope review; its defect is reported for owner approval, not silently corrected. No unrelated layout, styling, palette, typography, spacing, scheduling model, release gate, financial contract, or dashboard redesign is included. Required booking-stage disclosures remain. RF and RFL are untouched. No account deletion, production migration, Stripe activation, or production configuration change occurred. Bob's Burgers was not opened or modified.

## Deployment and remaining blockers

The validated application patch is prepared for main. Authorized Render deployment access is unavailable, so deployment must be manual using the exact commit reported with delivery. Auto-Deploy settings were not changed. Public probes describe the pre-deployment production site, not this local patch.

Remaining limitations: protected production logs/provider diagnostics and actual father-link attribution; exact Bob's Burgers/account inventory, administrator/dependency review, fresh recovery backup/restore, and final deletion approval; live-provider/notification/scheduler/reconciliation and production-resource acceptance; handwritten OCR recognition; the separately reported worker-subdomain quote Turnstile hostname issue. Checkout remains disabled. No unsupported claim of production resolution, provider health, comprehensive OCR, or completed cleanup is made.
