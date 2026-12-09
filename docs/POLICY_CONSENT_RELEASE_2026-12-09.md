# Targeted policy and payment-consent corrections

Legal approval remains pending. Production Checkout has not been activated, production settings have not been changed, and no live charge or refund was initiated. This report supersedes the earlier commercial-launch guide's statement that booking forms have no Terms checkbox; all other release gates remain in place.

## Implementation

1. The current Privacy Policy now says: "Free quote requests require one to three photos." Existing historical requests were not changed or invalidated.
2. Current Terms no longer describe worker-provided testimonials or gallery images as public features. Image-use permissions, verified-review protections, retention, historical transaction terms, and the complete previous policy text remain preserved.
3. The direct booking's final phone-confirmation action, quote-based booking continuation, and existing-payment resume control now have the same mandatory, initially unchecked agreement. Both policy names are accessible links to the dated policy document and its cancellation/refund section. Reading a policy does not check the box. Direct modal keyboard focus and trapping include the checkbox and links. No stylesheet or dashboard layout changed.

The exact statement is:

> I agree to JobFray's Terms of Service and Cancellation & Refund Policy.

The complete revised text is in [POLICY_TEXT_2026-12-09.md](POLICY_TEXT_2026-12-09.md). Public current policy: `/terms`; immutable dated copies: `/terms/versions/2026-11-28` and `/terms/versions/2026-12-09`.

## Versions and preserved financial rules

| Document/evidence | Version |
| --- | --- |
| Terms | `jf-terms-v2-2026-12-09` |
| Privacy | `jf-privacy-v2-2026-12-09` |
| Cancellation/refund policy | `jf-cancellation-refund-v1-2026-12-09` |
| Agreement statement | `jf-booking-consent-v1-2026-12-09` |

The revised combined document is effective December 9, 2026. The original document retains its November 28, 2026 effective date. The existing $3 fee, financial pricing-policy identifiers, refund/cancellation rules, and historical disclosure readers are unchanged; a new financial pricing policy would be inappropriate because those rules did not change.

## Server enforcement and evidence

Consent is not merely a disabled client button. Both booking submission paths validate explicit `accepted: true` with the exact current policy identifiers. Missing or false acceptance is rejected; stale identifiers require a refresh; client-supplied acceptance timestamps and extra fields are rejected. Existing hostname, quote authorization, CSRF, Turnstile, rate-limit, and tenant checks remain in force. The canonical-host rejection remains ahead of the new direct consent validation.

Before any booking payment provider creation, `BookingService.intent` must find valid recorded acceptance or validate and persist an explicit acceptance supplied by the existing resume-payment control. There is no sandbox exemption. The only application caller of `payments.create` remains this guarded method.

Evidence is append-only in the existing `JfAudit.document` JSON contract, with existing business/request foreign keys and database immutability protections:

- `BOOKING_POLICY_ACCEPTED`: Terms, Privacy, cancellation/refund, and statement versions; exact statement and archived-policy URL; server acceptance timestamp; immutable checkout-snapshot ID; recorded pricing and booking-disclosure versions; and the existing payment-attempt key `jf-fee:<booking ID>`.
- `BOOKING_POLICY_PAYMENT_BOUND`: original acceptance-record ID, the same payment-attempt key, and the provider Checkout session ID. The session remains associated with the existing booking and payment-event records.

Repeated acceptance does not overwrite its original timestamp or create duplicate evidence. A different booking needs its own evidence. Interrupted provider-session binding is recovered through the existing verified-payment flow, which appends the missing consent/session association idempotently. Existing paid/historical payments without the new metadata remain readable and reconcilable; no historical acceptance was invented or backfilled. Previously created provider sessions were not cancelled or altered.

## Schema and deployment

No Prisma model, historical migration, SQL grant, database connection budget, Stripe adapter, pricing model, or release gate changed. The new typed JSON fields reuse the existing immutable audit table, and disposable PostgreSQL validates that persistence contract. **No production migration is required or was executed.**

Deploy the exact completion-report commit through the existing manual Render process with `JOBFRAY_CHECKOUT_ENABLED=0` and Auto-Deploy off. No new environment variables are required. Final approval must cover the revised policies and this consent presentation. Do not set legal approval complete or enable live Checkout merely because implementation/tests pass. The owner-operated Stripe and production payment acceptance requirements in `COMMERCIAL_LAUNCH_ACCEPTANCE.md` still apply. No production Render or Stripe account configuration was accessed.

## Validation

All payment tests use isolated synthetic fixtures and transports; local results do not establish production Stripe readiness.

| Check | Final result |
| --- | --- |
| Complete regressions | **606/606 passed**, zero failures or skips, with bounded test-file concurrency. |
| Focused consent/security | Six new consent tests passed in memory and PostgreSQL; focused consent/host security run **10/10 passed**. |
| PostgreSQL | Consent **6/6**, quote lifecycle **27/27**, financial hardening **20/20**; all 15 historical migrations/catalog boundaries, restricted-role protections, fixture identity, and cleanup verified. |
| TypeScript | `npm run typecheck` passed; production build's TypeScript phase passed. |
| Strict ESLint | `npm run lint` passed with zero warnings; final browser fixture edits passed targeted strict ESLint. |
| Prisma | `npm run schema:validate` passed using a dummy loopback URL; no production connection was made. |
| Production build | `npm run build` passed with both dated policy routes. |
| Payment lifecycle | Existing success, failure, abandonment, expiry, duplicate/concurrent payment, webhook replay, quote supersession, capacity, notifications, reconciliation, and refund tests passed. New coverage proves no provider call without consent, stable evidence across retries, cross-booking/receipt rejection, and recovery after provider creation is interrupted. |
| HTTP/application | Both existing acceptance suites passed against local production-build servers with mock providers. |
| Browser/accessibility | Direct, quote-based, and resumed synthetic bookings passed; **10 scans, zero violations**, zero page errors. Direct consent checked at 320/390/768/1280 widths, including keyboard trapping, unchecked/checked behavior, policy-link navigation, and preserved form state. |
| PWA | Installation tests **38/38** passed; existing browser manifest, eligibility, responsive, install-state, and offline/privacy checks passed. No physical-device installation or production payment was claimed. |

Earlier attempts exposed a generated PostgreSQL test-path depth mismatch, a synthetic Turnstile token with the wrong format, a browser fixture randomly selecting a custom-quote-required service, and a browser submit racing its initial slot fetch. These fixtures were corrected without changing application behavior outside consent. The host-security regression also showed that the new direct-consent check had to remain after the existing host rejection; that ordering was corrected and revalidated. An existing concurrent-refund PostgreSQL test failed under mixed local load and passed with isolated sequential execution. No financial timeout, pool size, refund rule, or security gate was weakened.

The complete diff and the inventory below were reviewed. Scope assertions verify the exact six current-policy edits, verbatim preservation of the historical policy, unchanged financial disclosure strings, and test-fixture changes limited to explicit agreement input. Stylesheets, dashboard, Stripe adapter, runtime/release settings, Prisma schema/migrations, worker code, and dependencies are unchanged. `git diff --check` passed.

Local mobile evidence, intentionally outside Git:

- `artifacts/policy-consent/browser/direct-payment-consent-390.png`
- `artifacts/policy-consent/browser/resume-payment-consent-390.png`
- `artifacts/quote-journey/browser/quote-payment-consent-390.png`

Remaining production requirements: manual deployment with Checkout off, owner review/approval of the complete revised policies and consent presentation, verification that production records acceptance before payment, and the existing owner-operated Stripe/reconciliation/live-payment checks. No legal approval was inferred from these test results.

## Exact changed-file inventory and scope audit

| File | Authorized change |
| --- | --- |
| `app/api/core/route.ts` | 3: validate/record agreement and pass existing resume acceptance to the guarded payment boundary. |
| `app/terms/page.tsx` | 1, 2: required-photo wording, obsolete-feature removal, date, and refund-section anchor. |
| `app/terms/versions/2026-11-28/page.tsx` | 1, 2, 3: preserve the full dated policy text and stable consent-link destination. |
| `app/terms/versions/2026-12-09/page.tsx` | 1, 2, 3: preserve the full dated policy text and stable consent-link destination. |
| `components/core/PolicyConsent.tsx` | 3: shared unchecked, required checkbox with both accessible policy links. |
| `components/core/QuotePage.tsx` | 3: quote final-action checkbox, client guard, and explicit acceptance payload. |
| `components/core/RequestForm.tsx` | 3: direct final-action checkbox, client guard, payload, and necessary keyboard focus handling. |
| `components/core/ResumeCheckout.tsx` | 3: prevent the existing resume control from bypassing consent. |
| `docs/POLICY_CONSENT_RELEASE_2026-12-09.md` | 1, 2, 3: implementation, evidence, validation, scope, and deployment report. |
| `docs/POLICY_TEXT_2026-12-09.md` | 1, 2, 3: complete rendered revised policy and exact agreement text for final review. |
| `lib/core/booking.ts` | 3: receipt-authorized evidence, pre-provider guard, idempotent binding, and interrupted-binding recovery. |
| `lib/core/documents.ts` | 3: validate additive consent audit JSON while retaining old audit documents. |
| `lib/core/model.ts` | 3: optional typed evidence fields on existing audit records. |
| `lib/core/policy-consent.ts` | 3: exact version/affirmation validation and immutable booking/payment evidence. |
| `lib/core/quotes.ts` | 3: allow the explicitly validated consent input on the existing conversion contract. |
| `lib/policies/booking-consent.ts` | 3: versioned statement, policy links, and append-only release registry. |
| `scripts/phase3-smoke.mjs` | 3: explicit affirmative consent in synthetic valid booking submissions. |
| `scripts/policy-consent-browser.mjs` | 3: direct and resume consent, policy links, keyboard, mobile/desktop, server rejection, and synthetic confirmation acceptance. |
| `scripts/quote-appointment-browser.mjs` | 3: quote consent/links/accessibility checks; select a known bookable fixture and refresh its calendar deterministically. |
| `scripts/worker-onboarding-postgres.mjs` | 3: run consent regressions through the existing disposable PostgreSQL harness. |
| `tests/appointments.test.ts` | 3: supply explicit synthetic agreement at existing payment-intent fixture calls; no production bypass. |
| `tests/core.test.ts` | 3: supply explicit synthetic agreement at existing payment-intent fixture calls; no production bypass. |
| `tests/customer-abuse.test.ts` | 3: supply explicit synthetic agreement at existing payment-intent fixture calls; no production bypass. |
| `tests/fee-migration-support.ts` | 3: supply explicit synthetic agreement at existing payment-intent fixture calls; no production bypass. |
| `tests/financial-hardening.test.ts` | 3: supply explicit synthetic agreement at existing payment-intent fixture calls; no production bypass. |
| `tests/financial-worker.test.ts` | 3: supply explicit synthetic agreement at existing payment-intent fixture calls; no production bypass. |
| `tests/flat-fee.test.ts` | 3: supply explicit synthetic agreement at existing payment-intent fixture calls; no production bypass. |
| `tests/free-quotes.test.ts` | 3: supply explicit synthetic agreement at existing payment-intent fixture calls; no production bypass. |
| `tests/location-security.test.ts` | 3: supply explicit synthetic agreement at existing payment-intent fixture calls; no production bypass. |
| `tests/policy-consent.test.ts` | 1, 2, 3: policy archives, strict consent, actual API rejection, immutable evidence, retries, tenant/booking isolation, and crash recovery. |
| `tests/provider-fixtures.ts` | 3: supply explicit synthetic agreement at existing payment-intent fixture calls; no production bypass. |
| `tests/provider-workflows.test.ts` | 3: supply explicit synthetic agreement at existing payment-intent fixture calls; no production bypass. |
| `tests/public-experience.test.ts` | 1, 2: assert the revised policy effective date. |
| `tests/service-catalog.test.ts` | 3: supply explicit synthetic agreement at existing payment-intent fixture calls; no production bypass. |
| `tests/stripe-sandbox-safety.test.ts` | 3: supply explicit synthetic agreement at existing payment-intent fixture calls; no production bypass. |

Every modification is mapped above. No unrelated styles, layouts, wording, worker dashboard, worker processing, email templates, authentication settings, account data, service scheduling, or RF/RFL changes are included. Synthetic browser screenshots and detailed logs are retained under `artifacts/policy-consent/` and `artifacts/quote-journey/browser/`, outside Git.
