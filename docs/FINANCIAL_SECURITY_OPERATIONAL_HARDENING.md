# Assignment 14: Financial, security and operational hardening

## Scope and checkpoint
Assignment 13 was reviewed against its 22-path inventory and recorded SHA-256 acceptance evidence, then committed locally as `58cfdde79a9e07258c843e33faf8e1ca1e8a11ec` (`feat: finalize JobFray marketing and public experience`). Assignment 14 remains uncommitted. No production database, provider account, scheduler, release gate, remote branch or deployment was accessed or changed. HTTP smoke retains its established working-copy newline convention.

## Financial source of truth
Existing immutable payment events, checkout snapshots and recorded fee-policy amounts remain authoritative. New append-only FINANCIAL_FACT operation documents record validated provider observations; FINANCIAL_STATE is their rebuildable, payment-scoped reporting projection, not another ledger. A fenced observation lease prevents a slower provider read from overwriting a newer projection. Repeated identical observations are digest-deduplicated. SQL rejects observation mutation/deletion and requires the scoped immutable payment event and original amount.

The adapter independently retrieves the configured Stripe account, PaymentIntent, Checkout Session/charge as applicable, charge-scoped refunds/disputes and balance transactions. It binds environment, USD, original recorded amount, request/payment identity and card-only standalone funding. Connect application/transfer/destination structures are rejected. Nullable refund/dispute PaymentIntent fields require the independently verified charge binding. Provider list pagination is bounded at 1,000 objects and fails closed if incomplete; balance-detail requests are bounded at 12 and incomplete accounting is explicitly unknown. Historical 200/300/400/500-cent records remain readable/refundable. New appointments remain 300 cents; no service amount or quote-only charge is introduced.

### Events and authoritative transitions
Pinned API version remains `2026-11-18.endive`. Supported durable events:
- `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`.
- `payment_intent.succeeded`, `payment_intent.payment_failed`, `charge.succeeded`, `charge.refunded`, `charge.refund.updated`.
- `refund.created`, `refund.updated`, `refund.failed`.
- `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`, `charge.dispute.funds_withdrawn`, `charge.dispute.funds_reinstated`.

Raw-body signature verification precedes persistence. Supplied event account/environment/API version must match; an event is a locator, not authority to change financial state. Duplicate identifiers with conflicting digests are rejected. Out-of-order events cause fresh authoritative reads. Paid facts use the existing booking confirmation/capacity engine; late payments retain its refund-remediation path. Failed payment attempts remain separate evidence and cannot confirm appointments. Expired/open/abandoned sessions retain bounded polling and hold recovery. Browser redirects never prove payment.

Official contract evidence: [event types](https://docs.stripe.com/api/events/types), [raw signatures, duplicate and unordered delivery](https://docs.stripe.com/webhooks), [event envelope](https://docs.stripe.com/api/events/object). Refund statuses/partial amounts and dispute deadlines/refund restrictions follow the [refund object](https://docs.stripe.com/api/refunds/object), [refund creation](https://docs.stripe.com/api/refunds/create), [refund pagination](https://docs.stripe.com/api/refunds/list), [dispute object](https://docs.stripe.com/api/disputes/object) and [dispute pagination](https://docs.stripe.com/api/disputes/list). Actual fee/net/source fields follow the [balance transaction object](https://docs.stripe.com/api/balance_transactions/object). This assignment uses mocked transports, not live Stripe interoperability.

### Refunds and disputes
Fresh provider facts reserve pending refunds and subtract successful refunds before any new refund. The original durable authorization and recorded amount still govern eligibility. Per-payment leases, remaining-amount checks, persisted target amount and stable idempotency keys prevent concurrent over-refunds. Unknown in-flight writes are reconciled before retry. Retry generations require explicit administrator evidence and a fresh authoritative failed/canceled refund; three manual generations and the existing 20 financial attempts bound recovery. Expired idempotency windows require manual reconciliation rather than blind writes.

Full and partial externally initiated refunds are recorded without canceling an appointment. Full cumulative settlement projects REFUNDED; partial/pending amounts are displayed separately. Refund initiation never means completion. Open/lost or nonrefundable disputes prevent unsafe refunds. Disputes retain amount, status, deadline and adjustments; fresh resolution supersedes stale webhook ordering without changing original payment/appointment history. No evidence is automatically submitted.

## Administrator procedures and accounting
The verified allowlisted administrator console supports UTC date filtering, 25-row keyset pagination and JSON export of the current page. Dates use original immutable payment recording time, not payout date. Report gross receipts, confirmed/pending refunds, actual charge processing expenses, refund/dispute balance adjustments and supplied availability/status separately. Missing provider expenses are unknown. Tax liability and after-tax proceeds remain unknown; no tax-exemption conclusion is made. This is not a payout report or worker revenue dashboard.

1. Inspect financial attention records, provider identifiers and current facts; reconcile actual Stripe Dashboard facts before consequential action.
2. For disputes, note the supplied response deadline, review the original paid booking and evidence under restricted access, and respond manually through the dedicated JobFray account. Do not refund while provider restrictions apply. Record the administrative decision; do not alter history or claim that JobFray performed the worker's service.
3. Review worker cancellations, approved no-shows and late-payment remediation under existing authorization. Failed refunds require reconciliation before the explicit retry control. Acknowledging an external-refund operational review records evidence for that observation only; it cannot dismiss an unresolved dispute.
4. Review failed jobs and notification status; correct provider configuration separately if necessary, then use bounded authorized remediation. Provider acceptance is not proof of inbox delivery.
5. Abuse reports, review moderation and business suspension retain existing authorization/audit controls. Confirmation is required for consequential UI actions. No provider secrets or private notification bodies appear in the new issue DTOs.

## Workers and delivery reliability
All entry points require an explicit supported mode: `read_only`, `nonfinancial`, or `financial`. Missing, malformed and legacy `full` modes fail before persistence. Authentication, financial gates, bounded batches, retry limits and lease fencing remain mandatory. No scheduler was activated. Financial passes and recurring observation reads are bounded; unprocessed claimed leases remain recoverable.

Outbox delivery has eight automatic attempts with existing backoff, terminal FAILED state and sanitized failure reason. Permanent invalid destinations stop immediately. Up to three authorized manual retries are available only for eligible transient/configuration failures within safe idempotency boundaries. Provider message acceptance IDs are retained; uncertain expired idempotency windows require manual review. Push 404/410 deactivates only that subscription and completes the operation; permanent crypto/config failures are visible. Web Push is at-least-once with existing notification tags, not guaranteed exactly once or physical-device delivery. Notification failures do not undo bookings or duplicate quote/payment creation.

## Security review and changes
Existing registration ownership, password hashing/policy, verification/recovery/session revocation, CSRF, request capabilities, tenant isolation, quote/review/media authorization and trusted ingress are retained and regression-tested. Private receipt/quote UI clears on access failure or capability change. Administrator APIs independently require verified allowlisted sessions. The worker mode check runs before runtime access. Public/worker/customer projections expose only their intended financial summaries, not internal dispute detail or notification payloads. Media cleanup validates stored Cloudinary identity and tenant prefix before provider action and has a finite retry ceiling.

Required configuration rejects leading/trailing whitespace. CSP adds `base-uri 'none'` and `script-src-attr 'none'`; legacy inline script/style allowances remain for existing Next rendering and constrained themes. A complete nonce-only policy requires a separately verified rendering/cache architecture change; this assignment does not claim it. No arbitrary worker HTML/scripts are enabled. Existing trusted-host, ingress, secure cookie, upload/re-encoding, body limits and bot/rate controls remain intact. Browser identifiers are abuse signals, never record-access credentials.

A narrowly bounded Prisma retry now recognizes only P2028's exact **unable to start a transaction** acquisition error; expired/already-executed transactions remain nonretryable. Serializable isolation and pool limits remain intact; max transaction-acquisition wait is five seconds. This does not authorize replay of uncertain financial side effects.

Remaining limits: receipt capabilities deliberately preserve historical reusable receipt access; do not claim all confirmation links expire. Review receipt revocation/retention policy before broader distribution. Automated image contact-information screening is not comprehensive. No live ingress, real-provider delivery, live dispute or real-refund claim is made here. Existing historical Rental/Reservation contracts, old fee readers and compatibility routes are retained because historical obligations depend on them; obsolete broad `full` worker execution was removed.

## Retention proposal ? NOT approved for execution
No destructive retention job is enabled. `admin-retention-preview` accepts an explicit proposed number of days, returns at most 100 quote and 100 notification candidates, excludes converted quotes and preserves financial/audit/review records. It is a dry-run eligibility review, not deletion approval or a general retention runner.

| Data | Proposed review policy | Required safeguards |
| --- | --- | --- |
| Expired/declined free quotes and private job/contact data | Review redaction 30 days after closure | Exclude converted bookings, disputes, abuse/legal holds; explicit approval first |
| Private quote photos | Review with parent quote; existing configured unsubmitted/submitted cleanup windows require review | Owned asset only, durable deletion evidence; no image-screening claim |
| Anonymous browser signals and worker blocks | Review at 90 days/expiry | No permanent denial based solely on unverified contacts; preserve needed block audit |
| Rate-limit/challenge records | Existing operational expiration; review shortest effective window | Retain no raw bot token, bounded cleanup, no legal-retention assertion |
| Abuse reports | Review 180 days after resolution | Administrative/legal holds and harassment evidence override redaction |
| Notification bodies | Existing sent-body redaction; propose failed-body review after seven days | Keep delivery/idempotency evidence; do not retry redacted required content |
| Notification metadata | Propose 90-day review after final disposition | Preserve unresolved financial/security obligations |
| Reviews/moderation | No automatic deletion period established | Eligible booking proof, moderation history and appeal process |
| Financial snapshots, payments, refunds, disputes, accepted quotes and audit records | Preserve pending approved legal/accounting schedule | No destructive job, historical mutation or invented legally approved period |

Configured operational lifetimes are not legally approved retention periods. Implementing/activating destructive redaction after approval remains a separate controlled operation.

### Moderation procedure
Review public text for contact links/obfuscation, impersonation and harassment; inspect reported images manually for embedded contacts (no comprehensive automated OCR claim). Treat licensing/insurance as self-reported and investigate fraudulent claims without implying verification. Preserve original review/abuse evidence; use audited visibility moderation rather than worker deletion or paid removal. Suspend only under authorized business controls, preserving booking, refund and customer-rights obligations. Escalate legal/privacy requests and apply holds before deletion decisions.

## Release configuration ? names only
Database: `DATABASE_URL`, `JOBFRAY_DATABASE_ENABLED`, `JOBFRAY_RELEASE_DB_VERIFIED`; preserve pending-cutover `JF_PENDING_DATABASE_URL` where present, verified strict TLS/role/pool settings and explicit database acceptance. Never replace production configuration during this assignment.

Stripe: `STRIPE_SECRET_KEY`, `STRIPE_ACCOUNT_ID`, `STRIPE_WEBHOOK_SECRETS`, `STRIPE_INTEGRATION_IDENTIFIER`, `JOBFRAY_PROVIDER_ENV`, `JOBFRAY_REFUND_PROCESSING_ENABLED`. Register the supported financial event subscriptions only in a separately authorized provider operation; verify deployed raw-body signed delivery and account scope before activation.

Identity/ingress/admin: `JOBFRAY_PUBLIC_ORIGIN`, `JOBFRAY_BASE_HOST`, `JOBFRAY_EDGE_SECRET`, `JOBFRAY_WORKER_KEY`, `JOBFRAY_WORKER_MODE`, `JOBFRAY_ADMIN_EMAILS`, `JOBFRAY_CONFIRMATION_KEY`, `JOBFRAY_CONFIRMATION_KEY_VERSION`, `JOBFRAY_CONFIRMATION_PREVIOUS_KEYS`, `JOBFRAY_CUSTOMER_ID_KEY`.

Providers: `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `RESEND_API_KEY`, `JOBFRAY_EMAIL_FROM`, `GEOCODIO_API_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (matching public key).

Rate limits: `JOBFRAY_QUOTES_PER_WORKER_24H`, `JOBFRAY_QUOTES_PLATFORM_24H`, `JOBFRAY_QUOTES_IP_24H`, `JOBFRAY_BOOKING_ATTEMPTS_15M`, `JOBFRAY_BOOKING_IP_15M`, `JOBFRAY_FAILED_CHALLENGES_15M`, `JOBFRAY_FAILED_CHALLENGES_IP_15M`.

Release controls: `JOBFRAY_PRODUCTION_PROVIDERS`, `JOBFRAY_PROVIDER_OPERATIONS_ENABLED`, `JOBFRAY_RELEASE_PROVIDERS_VERIFIED`, `JOBFRAY_CHECKOUT_ENABLED`, `JOBFRAY_PUBLIC_INDEXING_ENABLED`, `JOBFRAY_FREE_QUOTES_ENABLED`, `JOBFRAY_SANDBOX`, `JOBFRAY_LOCAL_TEST`, database gates above, worker mode and refund gate. Production sandbox/local-test remain disabled; public Checkout/indexing/maintenance restrictions remain unchanged. Cloudflare scheduler must explicitly set `SCHEDULER_MODE`; no fallback or retention execution mode is supported. Maintenance routing stays active until separately approved. No new destructive-retention environment switch exists.

## Schema and preservation
Additive migration `20261128000400_financial_operational_hardening` expands the existing Outbox state constraint for FAILED and adds financial query indexes plus immutable financial-observation enforcement. No Prisma model/schema or previous migration is changed. Database acceptance baseline appends the fourteenth migration and fifteenth catalog boundary; all thirteen historical checksums and catalog-prefix boundaries remain intact. Restricted-role native PostgreSQL acceptance validates the same domain behavior, not a JavaScript network-guard assumption.

## Validation and inventory
Final command results, exact changed paths and source hashes are recorded below after acceptance. Local provider transports are mocked; native PostgreSQL is freshly provisioned, nonce-owned, loopback-only, restricted-role and cleaned up. No test uses an existing application database.

### Exact Assignment 14 changed-file inventory

- `app/admin/page.tsx`
- `app/api/core/route.ts`
- `app/api/worker/route.ts`
- `app/globals.css`
- `components/core/Confirmation.tsx`
- `components/core/OperationalConsole.tsx`
- `components/core/QuotePage.tsx`
- `components/core/WorkerJobs.tsx`
- `docs/FINANCIAL_SECURITY_OPERATIONAL_HARDENING.md`
- `lib/core/booking.ts`
- `lib/core/configuration.ts`
- `lib/core/documents.ts`
- `lib/core/financial-reconciliation.ts`
- `lib/core/media-operations.ts`
- `lib/core/model.ts`
- `lib/core/operational-admin.ts`
- `lib/core/payment-operations.ts`
- `lib/core/prisma-repository.ts`
- `lib/core/providers.ts`
- `lib/core/repository.ts`
- `lib/core/worker-dashboard.ts`
- `lib/core/worker-mode.ts`
- `lib/domain/financial-facts.ts`
- `lib/integrations/cloudinary.ts`
- `lib/integrations/configuration.ts`
- `lib/integrations/email.ts`
- `lib/integrations/http.ts`
- `lib/integrations/notifications.ts`
- `lib/integrations/provider-failure.ts`
- `lib/integrations/stripe.ts`
- `next.config.ts`
- `prisma/migrations/20261128000400_financial_operational_hardening/migration.sql`
- `scripts/financial-hardening-browser.mjs`
- `scripts/flat-fee-postgres.mjs`
- `scripts/phase6b/baseline.json`
- `scripts/phase6b/initialize.ts`
- `scripts/phase6b/local-verification.ts`
- `scripts/production-worker.mjs`
- `scripts/service-catalog-postgres.mjs`
- `scripts/worker-onboarding-postgres.mjs`
- `tests/appointments.test.ts`
- `tests/deployment-controls.test.ts`
- `tests/financial-hardening.test.ts`
- `tests/financial-provider-fixture.ts`
- `tests/financial-worker.test.ts`
- `tests/flat-fee.test.ts`
- `tests/hardening-browser-fixture.ts`
- `tests/hardening.test.ts`
- `tests/phase6b-initialize.test.ts`
- `tests/provider-workflows.test.ts`
- `tests/push-and-retention.test.ts`
- `tests/schema-compatibility.test.ts`
- `tests/stabilization.test.ts`
- `workers/jobfray-ingress.mjs`

### Final validation results

| Command/check | Result |
| --- | --- |
| `npm run typecheck` | PASS; zero TypeScript errors |
| `npm run lint` (`eslint . --max-warnings=0`) | PASS; zero errors/warnings |
| `npm test` | 471 passed, zero failed/cancelled/skipped; original coverage retained |
| `node --import tsx --test tests/financial-hardening.test.ts` | 20 passed, zero failures/skips |
| `node scripts/worker-onboarding-postgres.mjs --hardening` | 20 passed on PostgreSQL 17; all 14 migrations; restricted role, nonce/identity/loopback checks; owned cluster stopped and storage removed |
| Prisma `validate` with synthetic unreachable validation-only URL | PASS; no connection or migration against an existing database |
| `next build --webpack` | PASS; Next.js 16.4.6, clean sandbox environment, external/database network guard |
| `scripts/http-smoke.mjs` and `scripts/phase3-smoke.mjs` | Both PASS in a separate owned file sandbox; cleanup verified |
| `node scripts/financial-hardening-browser.mjs` | PASS; 16 scans at 320/390/768/1280; zero axe violations, overflow or page errors |
| `node scripts/worker-dashboard-browser.mjs` | PASS; 36 responsive/accessibility scans; zero violations/page errors |
| `node --test tests/pwa-installation.test.mjs` | 38 passed, zero failures/skips |
| `node scripts/pwa-browser.mjs` | PASS; eight browser check groups; no manifest/installability/console/overflow errors |
| Full and production-only `npm audit --json` | Both zero info/low/moderate/high/critical findings; dependencies/lockfile unchanged |
| Historical baseline/source checks | All 13 old migration checksums and 14 old catalog snapshots preserved as exact prefixes; Prisma schema unchanged; HTTP normalized content and 169 CRLF lines preserved |
| `git diff --check` | PASS |

The native concurrency test initially encountered a transaction-acquisition timeout while heavy validations ran concurrently. The final serial acceptance passes after the exact pre-start P2028 retry correction; expired/uncertain transactions remain nonretryable. One new browser locator initially matched both the real authorization error and Next's route announcer; narrowing it to the actual error resolved the harness ambiguity without an application-policy change.

The existing crash-recovery refund assertion now expects one provider write rather than two when authoritative metadata already binds the accepted refund: stale lease rejection, persisted provider identity and original idempotency assertions remain. Existing dispute tests now assert durable pending reconciliation rather than treating every dispute as an unsupported alert. Explicit scheduler fixtures now provide their execution mode; missing/unsupported modes remain negative cases. No tests were removed or newly skipped.

Evidence logs: `artifacts/hardening14-*.log`; PostgreSQL identity/cleanup report `artifacts/hardening-14/postgres-results.json`; browser results `artifacts/hardening-14/browser/results.json`, `artifacts/dashboard-12/browser/results.json` (existing harness location), and `artifacts/hardening-14/pwa/browser.json`. Screenshots include `artifacts/hardening-14/browser/administrator-reconciliation-390.png`, `administrator-reconciliation-1280.png`, `private-partial-refund-390.png` and `private-partial-refund-1280.png`. These synthetic evidence artifacts are ignored and are not staged.

## Remaining release requirements
1. Review this uncommitted batch and additive migration; apply only through a separately authorized deployment/database procedure with backup and rollback planning.
2. Keep maintenance, customer Checkout and indexing restrictions unchanged. Separately verify the deployed worker's explicit mode, gates, lease recovery and complete event subscriptions. No production scheduler or webhook configuration changed here.
3. Verify deployed signed financial webhook delivery and dedicated account identity using controlled authorized acceptance. Mocked tests do not prove live interoperability, payout settlement, refund execution or dispute handling in the actual account.
4. Confirm actual email delivery and physical-device Web Push separately; provider acceptance/Chromium simulation does not prove either. Existing provider eligibility and restricted database/TLS acceptance remain deployment-dependent checks.
5. Obtain applicable booking-fee tax, cancellation/refund and record-retention decisions. Unknown liabilities remain unknown; proposed retention periods and destructive execution are not approved.
6. Review legacy long-lived receipt-capability handling, CSP inline exceptions, manual image/contact moderation and provider object-history pagination limits. No comprehensive image screening, nonce-only CSP, universally expiring receipt link or complete payout accounting is claimed.
7. The removed legacy `full` worker mode no longer provides a combined destructive retention/media-cleanup execution path. Cleanup services remain bounded, but any future scheduler for them requires an explicit reviewed mode and retention authorization; financial and notification-only workers never run them implicitly.

Final branch: `feat/jobfray-rebuild`; HEAD: `58cfdde79a9e07258c843e33faf8e1ca1e8a11ec`. Assignment 14 consists of 54 changed/new paths, no staged files and no additional commit. No RF/RFL, remote Git, production settings, financial records or provider objects were modified. Available storage at final pre-report check: above 13 GiB; the 2 GiB stop threshold was never reached.
