# Assignment 9: Free quotes and structured appointment conversion

## Checkpoint and scope
Assignment 8 was reviewed and committed as `b7067abab5af0fcfce3a7d4234d6b908ab377f23` (`feat: implement customer identification and abuse protection`), exactly 25 authorized paths. The normalized-equivalent `scripts/http-smoke.mjs` discrepancy remained unstaged and untouched. Assignment 9 remains uncommitted on `feat/jobfray-rebuild`.

Quote requests/responses are free. Accepting/displaying a quote creates no Checkout. A separate appointment hold plus the existing payment-start path collects only the versioned 300-cent JobFray fee. Worker service prices are informational; no Connect, service-payment, tax-exemption assumption or production release activation is introduced.

## Reused infrastructure
The existing repositories, Serializable/advisory-lock transactions, generic JfOperation aggregate, request capabilities, 90-day host-only signed anonymous identity, Turnstile verifier, atomic abuse guards, owner authorization, private image pipeline, outbox, scheduling/capacity, immutable snapshots and verified payment/refund reconciliation are retained. Quote email capabilities use a distinct HMAC purpose and existing versioned confirmation keys, with hashed token persistence. No new secret is required.

## Lifecycle and structured terms
- SUBMITTED: seven days from submission, no financial request or Checkout.
- RESPONDED: one immutable structured response, seven days from response. Identical retries are idempotent; changed responses are rejected.
- DECLINED: owner-authorized terminal transition; private capability access revoked, outstanding guard released. An active payment hold/confirmed booking cannot be declined.
- EXPIRED: deterministic effective state for submitted/responded records at their expiry. Read projection does not rewrite history; expired guards no longer prevent new requests. Minimal terminal status remains visible during the capability grace period.
- CONVERTED: only verified paid appointment confirmation in the same transaction as capacity confirmation; terminal quote and accepted terms retained. Successful conversion releases the outstanding guard.

Response keys are exclusively `price`, `included`, `reasons`. Price is FIXED integer cents, or ESTIMATED integer minimum/maximum with maximum greater than minimum. Inclusion is LABOR_MATERIALS or LABOR_ONLY. Fixed quotes have no range reasons; estimates require at least one distinct predefined reason: MATERIALS, SCOPE, ACCESS, CONDITION, EQUIPMENT. Unknown keys, free text, attachments and custom justifications fail validation. Worker must preview before sending in the UI; server validation remains authoritative.

## Submission, privacy and capabilities
The form collects private customer name/email/phone, private mobile address only when needed, a bounded job description and at most three optional photos. The server validates current published service, QUOTE_REQUIRED pricing, fulfillment and service radius. It enforces browser-bound request capabilities, managed Turnstile action/hostname/replay checks, 3 quotes per worker/24h, 10 platform-wide/24h, multiple legitimate outstanding quotes with request-scoped lifecycle tracking, idempotency, worker-specific blocks and existing contact/IP signal limits. Contact values remain unverified signals, never customer authentication.

Worker list/API/notification projections omit customer name, email, phone and exact address before payment. Only job description, protected photos and coarse geography are shown. Text safeguards reject obvious contact/link circumvention while allowing labeled equipment/model references. Sharp normalizes image data/removes metadata; no OCR, QR detection or comprehensive image screening is claimed. Images still require human abuse/moderation review.

Email contains a request-scoped opaque capability in `/quote#access=...`, no PII or worker contact information. The browser removes the fragment and exchanges it for a host-only HttpOnly Strict cookie. Quote page is noindex/no-referrer and private/no-store through existing ingress/API contracts. Expected quote ID binds slot/conversion/receipt actions against cross-tab cookie changes. Capability is not a customer account or platform-wide identity. Token lasts until quote expiry plus seven days; declined access reveals terminal status only. Rotated signing keys must retain the required previous versions while their links are valid.

Quote photos expire after seven days, extended with a response; confirmed booking photos use existing 180-day retention. Existing abuse guard/contact-hash retention remains unchanged except the real outstanding guard is extended to the quote's seven-day expiry. Closed quote aggregate/history is retained; automatic erasure of private quote contact/job payloads is not implemented. Operators must establish and approve that retention/redaction policy before public release; immutable issued terms must not be silently rewritten.

## Conversion and payment safety
An eligible appointment selection creates one atomic hold, server-derived private selection and immutable accepted quote snapshot. Snapshot freezes quote ID/version, service identity/name, fixed/range amounts, inclusion/reasons, fulfillment, scheduling/buffers/radius and existing fee-policy facts. No customer-supplied amount or private contact override is accepted. Current service/scheduling/capacity/geographic checks still apply.

Concurrent conversion cannot create multiple active bookings. An active/confirmed attempt resumes its original request. After hold expiration, a replacement is allowed only after the previous unpaid provider session is verified expired, or the existing refund reconciliation has completed. Paid, pending or uncertain provider state fails closed; financial retry never simply assumes a 15-minute hold closes the one-hour provider session. Existing session idempotency and durable creation markers are preserved. The conversion key is scoped to the prior attempt so the same browser button key can safely retry after a verified closed/expired attempt; active attempts always resume rather than duplicate. Holds made while the quote was valid may finish within their existing hold window; late payments retain existing remediation/refund rules.

Verified payment confirms capacity and the quote atomically, releases contact information only through existing protected confirmation/owner views, queues worker notifications and one protected customer booking-confirmation email. Duplicate webhooks cannot repeat conversion or confirmation notifications. Failed/abandoned attempts retain original financial snapshots and can release capacity/retry through existing rules. Historical paid QUOTE transactions and 200/300/400/500-cent policy/refund readers remain compatible; new paid quote-only Checkout stays forbidden.

## Schema, migration and configuration
No Prisma model or schema changes. Additive migration `20261128000100_free_quote_conversion` extends SQL validation for accepted structured quote snapshots; validates free-quote scope/transitions/immutable source and issued response; defers converted-state verification until a confirmed scoped booking exists. Historical snapshot validation branch is retained. All first ten migration bytes/checksums and prior catalog boundaries are preserved; only migration eleven and its catalog boundary are appended to the acceptance baseline.

`JOBFRAY_FREE_QUOTES_ENABLED` defaults to `0` in both example manifests. Opening it requires existing verified provider operations, customer identity key and production Turnstile configuration. Existing `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `JOBFRAY_CUSTOMER_ID_KEY`, confirmation key/version/previous-key configuration, email/push/storage/database settings are reused without changes to real environment values. Quote submission can be independently enabled without financial Checkout; conversion still requires the existing Checkout release gate. All production gates and maintenance remain untouched.

## Acceptance evidence
Final results and limitations are recorded below after acceptance. All provider calls use local/mock adapters; PostgreSQL acceptance uses only new loopback clusters, random restricted application roles, independent cluster identity and nonce verification. No production database, Stripe object, live provider or infrastructure changes.

The unchanged legacy `scripts/http-smoke.mjs` currently fails its prior `/how-it-works` canonical expectation: checkpoint source already permanently redirects to `/find#fees`. Its known line-ending discrepancy is preserved. Existing application smoke and dedicated quote/browser checks separately exercise current routes; this failure is not hidden or weakened.

## Exact Assignment 9 file inventory

- `.env.example`
- `app/api/core/route.ts`
- `app/media/[id]/route.ts`
- `app/request/[slug]/[offeringId]/page.tsx`
- `app/terms/page.tsx`
- `components/PaymentDisclosures.tsx`
- `components/core/BotCheck.tsx`
- `components/core/Dashboard.tsx`
- `components/core/ManagementForms.tsx`
- `components/core/RequestForm.tsx`
- `components/core/SetupFields.tsx`
- `components/core/SiteView.tsx`
- `docs/production.env.example`
- `lib/core/abuse.ts`
- `lib/core/booking.ts`
- `lib/core/configuration.ts`
- `lib/core/documents.ts`
- `lib/core/http.ts`
- `lib/core/media.ts`
- `lib/core/model.ts`
- `lib/core/providers.ts`
- `lib/core/runtime.ts`
- `lib/core/security.ts`
- `lib/core/validation.ts`
- `lib/domain/fee-policy.ts`
- `lib/domain/service-catalog.ts`
- `lib/domain/types.ts`
- `lib/integrations/email.ts`
- `scripts/flat-fee-postgres.mjs`
- `scripts/phase6b/baseline.json`
- `scripts/phase6b/initialize.ts`
- `scripts/phase6b/local-verification.ts`
- `scripts/service-catalog-browser.mjs`
- `scripts/service-catalog-postgres.mjs`
- `scripts/worker-onboarding-postgres.mjs`
- `tests/phase6b-initialize.test.ts`
- `tests/schema-compatibility.test.ts`
- `app/quote/page.tsx`
- `components/core/QuoteDashboard.tsx`
- `components/core/QuotePage.tsx`
- `components/core/QuoteRequestForm.tsx`
- `components/core/QuoteTerms.tsx`
- `docs/FREE_QUOTES_STRUCTURED_BOOKING.md`
- `lib/core/quotes.ts`
- `lib/domain/quotes.ts`
- `prisma/migrations/20261128000100_free_quote_conversion/migration.sql`
- `scripts/free-quotes-browser.mjs`
- `tests/free-quotes.test.ts`

Excluded, pre-existing: `scripts/http-smoke.mjs`.

## Final validation (local only)
- TypeScript (`tsc --noEmit` / `npm run typecheck`): exit 0, zero errors.
- ESLint (`eslint . --max-warnings=0` / `npm run lint`): exit 0, zero errors/warnings.
- Complete TypeScript regression suite: 394 passed, 0 failed, 0 skipped; all pre-existing definitions preserved.
- PWA regression suite: 38 passed, 0 failed, 0 skipped. Combined unique local regression cases: 432.
- Prisma validation: exit 0, dummy non-listening loopback URL; no database access required.
- Production webpack build: exit 0, isolated synthetic sandbox configuration and external-network guard.
- Quote PostgreSQL suite: 18 passed, zero failures/skips. Includes 64 valid response combinations, malformed fields/amounts, positive/negative mobile geography, contact privacy, private metadata-stripped photos, capability isolation, Turnstile/replay, blocking, expiry/decline, concurrent conversion, same-key closed-session retry, duplicate signed mock payments, immutable accepted terms and confirmation email idempotency. Direct SQL identity/response/conversion tampering must fail with the expected constraint messages.
- Historical fee PostgreSQL suite: 9 passed, zero failures/skips; historical paid quotes and refunds retained.
- Service-catalog PostgreSQL suite: 11 passed, zero failures/skips.
- Each database run applies all 11 migrations, validates independent cluster identity/nonce/restricted role and preserves prior financial hashes. Each temporary cluster was stopped and its owned storage removed. Per-case Prisma pools are closed to bound connection/resource use.
- Existing application HTTP smoke: passed registration, ownership verification, login/CSRF, onboarding, catalog/publication/discovery privacy, QR, upload, idempotent mocked booking/payment/confirmation/calendar and paid quote-only rejection.
- Dedicated free-quote browser: complete submission -> worker preview/response -> protected quote -> appointment -> verified mocked 300-cent confirmation; 16 scans at 320/390/768/1280, zero WCAG A/AA violations or page errors. Customer email recipients are unique per run to avoid selecting older synthetic inbox records. Quote-link fragment navigation is exercised from an already-open quote page.
- Existing catalog browser: 20 responsive/accessibility scans, zero violations/page errors; retired creation/payment paths remain rejected.
- Existing abuse browser: 4 scans, zero violations/page errors; mock HTTPS host-only cookie security, authorized block/report/unblock and mocked interaction-only widget preserved.
- Unchanged legacy HTTP smoke: FAILED at its pre-existing `/how-it-works` canonical assertion, which expects that pathname although the checkpoint already redirects to `/find#fees`. No test was bypassed or weakened; the file remains untouched and normalized-equivalent to HEAD.
- Intermediate JSON key-order, label selector and reused synthetic-recipient fixture problems were corrected. An overloaded disposable run had one connection failure; final bounded sequential acceptance passed. These are not claimed as live-provider results.
- Final reviewed runtime/source/test hashes stayed unchanged across final acceptance; hash evidence and sanitized logs are under ignored `artifacts/quotes-9/`. No real credentials or generated artifacts are part of the 48-path inventory. `git diff --check` passed; nothing staged.

## Remaining release requirements
Review this uncommitted implementation and additive migration. Separately authorize any production migration/deployment or gate changes. Live Turnstile, Resend, VAPID/physical-device push, authenticated provider media delivery and Stripe interoperability were not contacted in this assignment; only local/mock acceptance is claimed. Resolve the legacy HTTP expectation in a separately reviewed change preserving its known line endings. Establish closed-quote PII retention/redaction and image-contact moderation procedures before public release. Preserve the existing tax/readiness acceptance gates; booking-fee tax treatment is not assumed exempt.

Final branch: `feat/jobfray-rebuild`; HEAD/checkpoint: `b7067abab5af0fcfce3a7d4234d6b908ab377f23`. Assignment 9: 48 unstaged paths (37 modified, 11 new), plus the separately preserved HTTP smoke discrepancy. No Assignment 9 commit, push or deployment. Final free space: 16.472 GiB.
