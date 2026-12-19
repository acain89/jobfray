# December 19 customer experience refinement

Status: implemented and locally verified; prepared for commit review, not committed, deployed, or pushed. Production acceptance remains required. No live charges, refunds, provider notifications, production database writes, or environment changes were performed.

## Payment confirmation findings

The signed Stripe webhook handler durably queues payment events. The existing financial worker subsequently verifies payment and performs booking/allocation transitions. A Checkout redirect can therefore precede confirmation. Previously, the receipt component fetched once, rendered the raw pending status as an unconfirmed request, and offered a continuation control while processing could still be underway. That combination explains the stale, misleading interface and the opportunity to revisit an already closed payment session.

The corrected receipt polls protected, server-authoritative state every three seconds, uses a three-minute automatic waiting window, and provides manual status recovery afterward. Neither polling nor a redirect confirms payment, creates a hold, extends its deadline, consumes consent, or starts another payment. A failed read retries within the same waiting window. Unresolved attempts never display a payment control. An expired request is presented as unpaid only after its existing Checkout reconciliation operation is complete; ambiguous states remain under verification. Existing late-payment refund/recovery processing is unchanged.

This source-level cause and delayed-processing behavior were reproduced locally. The precise latency of the owner's production transaction, including any database or worker delay, has not been established from current production logs. No claim is made that the existing financial scheduler has become instantaneous.

## Changes

- Appointment selection retains service, fulfillment, date, and time. Price spacing is increased below appointment buttons, while summary spacing is reduced. Customers can explicitly change their appointment without being required to select it again.
- The direct form contains the selected service and price, necessary customer fields, conditional mobile address fields, optional notes, one fee disclosure, mandatory versioned policy acceptance, and Book Now. Legacy request-type, rental, reservation, quantity, party-size, visible review, and phone-confirmation steps are removed from this customer form. Internal server validation remains in use.
- The fee explanation opens in a dismissible, accessible modal. Policy links preserve the active form. Opening either creates no booking or payment.
- New $3 Stripe sessions receive the requested concise cancellation/refund text and immutable full-policy links. Historical records, payment amounts, API version, session reconciliation, and release gates remain unchanged. Hosted Stripe text/link rendering requires manual acceptance.
- Pending direct and quote bookings lead back to their original protected status rather than requesting consent or payment again. Quote access remains capability-authorized and bound to the original quote/request.
- The confirmation page presents the reference, business, service, readable business-local date/time, applicable location, fee, service price, business contacts, calendar/print/copy/cancel controls, concise rescheduling guidance, and relevant refund information. Raw statuses, empty refund totals, redundant personal fields, and repeated payment explanations are omitted.
- Business contacts come from the booked business record after confirmation, independently of customer contact fields. Customer confirmation emails use the same authoritative business identity. Their private delivery summary is frozen in the existing notification operation for stable retry content and provider idempotency. No schema change is required.
- Search cards show linked business name, certified public ZIP, existing coarse distance, and service names. Existing result qualification, distance sorting, canonical website links, and privacy protections remain unchanged. Repeated marketing/payment sections are removed from discovery; full policy and fee explanations remain accessible at booking and through legal pages.

## Persistence, environment, and scope

No Prisma schema, historical migration, package dependency, environment variable, fee, hold duration, financial release gate, database connection budget, or production record was changed. The existing hold remains 900 seconds, starting only when the final validated booking submission is accepted server-side. Existing consent versions and evidence remain authoritative.

Worker dashboard components and worker appointment controls are preserved. Customer-specific CSS is appended without altering existing stylesheet rules. RF and RFL are untouched. All application changes map to the December 19 customer journey, confirmation/contact isolation, pricing text, or compact discovery requirements. Test changes cover those requirements and update superseded presentation expectations.

## Validation

Final TypeScript, strict ESLint, Prisma validation, and production build passed. The full application regression run passed 618/618 tests, including payment lifecycle, capacity/concurrency, authorization, policy acceptance, and PWA regressions.

The synthetic HTTP application journey passed registration, verification, publication, discovery privacy, service booking, idempotent mock payment, confirmation, and calendar checks. PWA browser checks passed. Customer browser acceptance passed with 12 accessibility scans reporting zero violations at supported mobile and desktop widths, including 320, 390, 768, and 1280 pixels.

Six new receipt/contact/email tests also passed against disposable PostgreSQL earlier in this task. Final isolated PostgreSQL reruns passed 20/20 appointment tests and 28/28 quote tests, with owned cluster cleanup verified. Quote browser acceptance passed protected email-link navigation, fixed/range pricing, fulfillment preservation, disabled/enabled mock Checkout, mandatory consent, refresh, and duplicate-booking prevention. Its five accessibility scans had zero violations, for 17 successful scans across the two customer journey scripts. These checks use mocked provider transports where applicable; they do not prove delivery to a real inbox or a live charge.

Initial validation attempts encountered a restricted Windows token failure during Node user lookup and PostgreSQL initialization. Those checks were rerun outside that restriction using isolated synthetic fixtures. Concurrent PostgreSQL runs encountered transaction and connection timeouts, including fixture registration in the quote suite; their final isolated reruns passed without changing application timeouts or connection limits. A browser harness cleanup call unsupported by the installed Playwright version was corrected before the successful customer run.

Validation commands: `npm run typecheck`, `npm run lint`, `npm run schema:validate` (a dummy loopback URL, without connecting), `npm run build`, `node --import tsx --test --test-concurrency=2 tests/*.test.ts`, `node scripts/http-smoke.mjs`, `node scripts/phase3-smoke.mjs`, `node scripts/pwa-browser.mjs`, `node scripts/policy-consent-browser.mjs`, `node --import tsx scripts/quote-appointment-browser.mjs`, and `node scripts/worker-onboarding-postgres.mjs` with `--customer`, `--appointments`, and `--quotes` respectively. The quote browser command requires the TypeScript loader because it exercises the real email adapter with a mocked transport.

Final scope audit passed: the complete changed-file inventory and diff were inspected against the authorized customer workflow requirements. `git diff --check` passed. A baseline comparison verified unchanged worker appointment-control code, the entire pre-existing stylesheet prefix, Prisma schema, package dependencies, payment operations, financial worker, and consent-recording implementation. No unrelated changes were retained. No deployment commit was created; the working-tree change set remains uncommitted and unpushed for owner review.

### Final pre-deployment verification

After the successful complete quote browser run, screenshot review prompted two additional CSS spacing rules scoped to the quote page, with a corresponding page class. TypeScript, strict ESLint, and the production build passed again with that final application code. The subsequent quote browser repeat timed out waiting for the retained appointment summary. A retry intended to capture the cause then crashed with `Fatal process out of memory: Zone` before producing page diagnostics; the subsequent redundant lint retry crashed identically. Temporary diagnostic-only changes to the browser script were removed, restoring its previously passing implementation.

The earlier read-only inspection found no orphaned test browsers and approximately 209 MiB of free physical memory and 297 MiB of free virtual memory on the Windows host. No unrelated processes were terminated. The exact cause of that earlier retained-selection timeout was not conclusively established.

At the owner's final verification request, the outstanding quote browser regression was rerun independently, without concurrent build or test processes. It completed successfully with exit code 0 on the final application code, including the quote-spacing changes. Its five accessibility scans had zero violations, and it recorded no page or console errors. The refreshed direct-selection and quote-consent screenshots were visually inspected alongside the existing discovery, direct-form, pending, and confirmed screenshots. The previous local browser-validation blocker is closed; the earlier intermittent timeout is not claimed to have a proven root cause or a separate application fix.

Strict ESLint was also rerun independently and passed with zero warnings. Final verification evidence is stored in ignored `artifacts/customer-dec19/quote-browser-final-review.log`, `artifacts/customer-dec19/contact-isolation-final-review.log`, and `artifacts/customer-dec19/lint-final-review.log`. No remaining local application defect or pre-commit validation blocker was found in this verification. Hosted Checkout rendering, live transaction timing, physical-device acceptance, and actual production inbox delivery remain the post-deployment manual checks below.

The focused contact-isolation suite was then rerun separately: 6/6 tests passed. Synthetic business contacts (`business@example.test`, `+19365550123`) differ from synthetic customer contacts (`customer@example.test`, `+12345678900`). The protected receipt and confirmation-email payload use business contacts after successful confirmation, omit customer contact details from business-contact presentation, prevent premature contact release, and retain invalid/revoked/cross-quote access rejection. Email-provider acceptance was mocked; actual production inbox delivery remains a manual acceptance item.

The complete 31-file inventory and diff were reviewed again. Added content and new files were checked for live provider credential patterns, private keys, credentialed database URLs, production payment identifiers, and original private address/image references; no matches were found. Manual review confirmed that contact data and keys in the new tests are explicitly synthetic. Build outputs, screenshots, browser results, logs, and generated PostgreSQL fixtures remain under ignored paths and are excluded from the commit contents. No application functionality changed during final verification; only this report was updated.

Commit preparation: stage only the 31 listed source, test, script, and report files; proposed message: `Refine customer booking and payment confirmation experience`. Do not push or deploy until separately authorized. Deployment needs no migration, dependency installation change, environment-variable change, or release-gate change. After authorization, deploy the reviewed commit through the existing main/Render workflow and perform the production acceptance checks below. No live charge or refund was initiated during verification.

Mobile screenshots inspected:

- `artifacts/policy-consent/browser/compact-discovery-390.png`
- `artifacts/policy-consent/browser/book-now-form-390.png`
- `artifacts/policy-consent/browser/pending-verification-390.png`
- `artifacts/policy-consent/browser/confirmed-appointment-390.png`
- `artifacts/quote-journey/browser/direct-selected-390.png`
- `artifacts/quote-journey/browser/quote-payment-consent-390.png`

The form screenshot was taken during recoverable phone validation, and therefore includes that validation message. Synthetic sandbox banners and fixture contact details do not represent production copy or actual customers. Viewports were tested in Chromium; physical-device and hosted Stripe acceptance remain manual.

## Manual production acceptance after review

1. Review the diff and deploy only after approval. Preserve current release gates and settings.
2. The owner should verify a direct and a quote-based booking using their separately authorized payment tests. Confirm selected appointment/pricing preservation, the concise hosted Checkout text, and accessible complete policy links.
3. Verify that a successful payment first shows confirmation progress when processing is delayed, then automatically displays the same confirmed appointment without another payment or consent prompt.
4. Correlate signed webhook receipt, queued operation, worker processing, verified payment, allocation, and notification timestamps for the test reference. Inspect transient database failures if any delay remains.
5. Verify actual customer confirmation email receipt and authoritative business phone/email with intentionally distinct customer contacts. Local mock acceptance is not proof of inbox delivery.
6. Check calendar download, printing, link copying, protected link authorization, and cancellation with the existing rules. No automated test here initiated a live refund.
7. If verification remains unresolved after the waiting window, retain the original booking reference, use Check status/support, and investigate the original transaction. Do not create another payment to resolve an ambiguous one.

## Changed-file inventory

Application and integrations:

- `app/api/core/route.ts`
- `app/confirmation/page.tsx`
- `app/find/page.tsx`
- `app/globals.css`
- `app/request/[slug]/[offeringId]/page.tsx`
- `components/BookingFeeHelp.tsx`
- `components/core/AppointmentControls.tsx`
- `components/core/Confirmation.tsx`
- `components/core/QuotePage.tsx`
- `components/core/RequestForm.tsx`
- `components/core/SelectedAppointment.tsx`
- `components/core/SiteCalendar.tsx`
- `lib/core/booking.ts`
- `lib/core/discovery-contract.ts`
- `lib/core/payment-progress.ts` (new)
- `lib/core/providers.ts`
- `lib/core/quotes.ts`
- `lib/integrations/email.ts`
- `lib/integrations/notifications.ts`
- `lib/integrations/stripe.ts`

Validation and report:

- `scripts/http-smoke.mjs`
- `scripts/policy-consent-browser.mjs`
- `scripts/quote-appointment-browser.mjs`
- `scripts/worker-onboarding-postgres.mjs`
- `tests/branding.test.ts`
- `tests/customer-journey.test.ts` (new)
- `tests/free-quotes.test.ts`
- `tests/launch-interface.test.ts`
- `tests/providers.test.ts`
- `tests/public-experience.test.ts`
- `docs/CUSTOMER_EXPERIENCE_2026-12-19.md` (new)

Evidence is stored under ignored `artifacts/customer-dec19`, `artifacts/customer-dec19-pg`, `artifacts/policy-consent/browser`, `artifacts/quote-journey/browser`, `artifacts/appointments-10`, and `artifacts/quotes-9`. All fixtures are synthetic.
