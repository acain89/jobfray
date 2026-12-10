# Six targeted booking corrections — December 9, 2026

This release changes the booking form and its isolated validation fixtures only. No production setting, record, payment, refund, policy version, database connection budget, or release gate was changed. RF and RFL were not accessed or modified.

## Implementation and preserved behavior

1. Removed Find available times. Availability loads for an existing selected date and reloads when the date, fulfillment, or applicable party size changes. Input changes immediately invalidate outstanding requests and clear slots, selection, and the previous availability message. Effect cleanup and a request generation prevent older successful or failed responses from updating the current context. Existing server-side duration, business-hours, geography, notice, and capacity enforcement is unchanged.
2. Changed the label to Phone number. Inspection verified that the existing server normalizer already supports all six requested US formats, emits E.164, rejects malformed or incomplete numbers with the requested error, and preserves existing international syntax support. That implementation was left unchanged. The existing confirmation formatter displays the normalized number. No SMS verification, dependency, or new phone-ownership claim was introduced.
3. Added the exact requested notes guidance directly beneath Notes (optional), with an accessible description association. Notes remain optional and retain the existing length and privacy validation.
4. Removed the standalone Before you continue block. The review/payment summary still shows the separate $3 fee and total. The required, initially unchecked consent control and both immutable policy links remain unchanged. Stripe's existing pre-payment submit disclosure already contains the fee, cancellation, verified no-show, and provider-confirmed refund provisions. The archived Cancellation & Refund Policy remains linked before continuation. No required disclosure was exclusive to the removed block, and its paragraph was not copied elsewhere.
5. Removed the old expiration sentence above Pay Now. Added the exact requested bold sentence beneath both phone-confirmation action buttons: **Your 15-minute checkout window starts after you confirm your phone number.** Phone controls and mandatory consent remain unchanged.
6. Verified the existing hold start rather than changing it. Opening the website, selecting dates/times, reviewing details, opening the phone panel, and checking consent do not create a booking hold. The final Yes — Continue to Payment handler sends the checkout request only with affirmative consent. The API validates current consent and the confirmed normalized phone before invoking booking admission. Server time supplies the new request's createdAt and its deadline, exactly 900 seconds later. Request capability, CSRF, Turnstile, price review, geographic admission, idempotency, and capacity checks remain in force.

## Exact timing and recovery contract

- A valid final submission starts the authoritative appointment hold; the browser does not choose its deadline.
- API regression waits 20 simulated minutes after review, proves invalid/missing consent creates no request/allocation, and then verifies a fresh full 900-second hold after valid final submission.
- Repeating the same accepted submission one minute later returns the original request, original allocation, and original deadline. Existing concurrency regressions cover parallel idempotent submissions.
- Verified payment processed at 899.999 seconds confirms once. Processing at exactly 900 seconds or later retains the existing refund-required recovery and releases the allocation; duplicate event delivery does not duplicate recovery.
- An unpaid hold is released by the existing expiry reconciliation. Its unpaid Stripe session is expired by the existing provider-operation worker once that operation is due. Background scheduling and bounded retries mean provider-session expiration and persisted cleanup need not occur at the exact deadline; admission and capacity eligibility still use the authoritative deadline.
- Stripe's existing nominal session deadline remains one hour from request creation. This release does not change that adapter contract. The effective appointment hold is 15 minutes; a still-open provider page does not extend it. Late verified success cannot reinstate expired capacity and retains the existing financial recovery protections.
- The boundary is evaluated when JobFray verifies/processes payment. A provider success whose verification arrives after expiry follows existing recovery rather than an automatic booking resurrection. No change to that approved financial model was made.

## Exact changed-file inventory

| File | Scope mapping |
| --- | --- |
| `components/core/RequestForm.tsx` | Corrections 1–5; preserved final-confirmation timing for correction 6. |
| `tests/policy-consent.test.ts` | Phone-format coverage, mandatory-consent/hold-start API evidence, exact boundary handling, and unpaid-session expiration. Also runs against disposable PostgreSQL. |
| `tests/public-experience.test.ts` | Replace the obsolete assertion requiring the removed block with assertions for its absence, retained consent, and preserved cancellation/refund disclosure. |
| `scripts/policy-consent-browser.mjs` | Automatic initial/date loading, reordered responses, selection clearing, six phone formats, invalid phone recovery, optional notes, removed block, notice placement, and no pre-confirmation hold. |
| `scripts/appointments-browser.mjs` | Remove the obsolete manual-availability click from the historical fixture. |
| `scripts/onboarding-browser.mjs` | Remove the obsolete manual-availability click from the historical fixture. |
| `scripts/phase5-browser.mjs` | Remove the obsolete manual-availability click and update the renamed phone locators. |
| `scripts/public-experience-browser.mjs` | Remove the obsolete manual-availability click and update the renamed phone locator. |
| `docs/BOOKING_SIX_CORRECTIONS_2026-12-09.md` | This implementation, validation, scope, and deployment report. |

Only the current focused consent and quote browser suites are used as end-to-end evidence below. Older milestone scripts received only locator/click maintenance for these authorized corrections; unrelated obsolete expectations were not redesigned or represented as newly passing suites.

## Validation

All runtime validation uses synthetic local fixtures, disposable PostgreSQL, and simulated or blocked provider transport. No live charge or refund was initiated.

- Focused consent, phone, and hold timing tests: 10/10 passed.
- Disposable PostgreSQL consent/timing acceptance: 10/10 passed.
- Disposable PostgreSQL appointment acceptance: 20/20 passed, including concurrent retry protection, capacity restoration, and late-payment recovery. Both disposable clusters were stopped and their owned temporary storage removed. Historical migration/catalog and financial-record preservation assertions passed.
- TypeScript: passed.
- Strict ESLint (`--max-warnings=0`): passed.
- Prisma validation: passed with a nonconnecting dummy loopback URL.
- Production build: passed.
- Focused real Chromium booking acceptance: passed. Initial and changed-date availability, reordered responses, all six US phone formats, normalized confirmation, invalid-number recovery, no pre-confirmation holds, notice placement, required unchecked consent, policy links, keyboard focus, and resumed payment were verified. Five accessibility scans at 320/390/768/1280 widths and resumed consent reported zero violations and no page errors.
- Existing quote-to-appointment browser acceptance: passed. Fixed/range quotes, fulfillment, authorization transfer, disabled/enabled synthetic Checkout, duplicate protection, and consent were exercised. Five accessibility scans reported zero violations and no page or console errors.
- HTTP acceptance: passed.
- Application HTTP acceptance: passed, including synthetic payment/confirmation/idempotency and free-quote payment rejection.
- PWA installation regressions: 38/38 passed.
- PWA browser acceptance: passed, with no manifest, installability, console, or responsive errors. Native/iOS installation events are simulated; no physical installation is claimed.
- The first full application run passed 609/610 tests; the sole failure asserted that the expressly removed Before you continue paragraph must remain in the form. Updated only that related regression to check the removal, retained consent, and existing transaction-stage rules. The focused public-experience suite passed 10/10 after the update.
- Final complete application/security/payment-lifecycle regression rerun: **610/610 passed**, with no failures, skips, or cancellations.

Local screenshots: `artifacts/policy-consent/browser/direct-payment-consent-390.png` and `artifacts/policy-consent/browser/resume-payment-consent-390.png`. The revised phone panel was visually inspected: the required bold notice appears beneath both action buttons without overlap.

## Scope audit and deployment

Inspected the complete nine-file inventory and Git diff before commit. Each modification maps to one of the six corrections, its regression fixtures, or this report. No unauthorized modifications were present to revert. `git diff --check` passed. Automated comparisons verified that the four historical browser-fixture edits contain only removed-button and renamed-phone updates, and that eleven protected scheduling, phone, consent, financial, schema, and styling contracts match the baseline exactly.

No changes to worker/dashboard components, CSS, scheduling or financial engines, phone normalization, policy text/versions, consent implementation, schemas/migrations, dependencies, production settings, or historical records are included. No production migration is needed. Deploy the returned exact commit manually through the existing deployment process without changing environment variables or release gates.

Local acceptance does not prove live Stripe or production browser behavior. The prior production session investigation established an unpaid, API-expired session; these six corrections do not establish why the earlier card submission did not complete. Any further live acceptance remains owner-operated and separately controlled.
