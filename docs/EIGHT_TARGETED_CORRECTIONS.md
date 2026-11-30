# Eight targeted corrections

## Status and scope

Corrections 1–6 and 8 are implemented. Correction 7 is partially resolved: the exact owner-provided photograph is blocked as an unreliable screening operation, but its contact information is not reliably recognized. No comprehensive handwriting-screening claim is made.

The owner separately approved matching-worker-subdomain access for quote capabilities, quote photo uploads, and quote submissions. Other mutation origins, Checkout host restrictions, and release gates are unchanged.

| Correction | Result |
| --- | --- |
| 1 | Exact requested landing sentence; surrounding card unchanged. |
| 2 | One `checkSchedule` business-hours boundary for every service fulfillment method. Full duration must fit one opening interval, with exceptions and blocked periods honored. Missing hours fail closed. Generated Step 5 previews use this same validator and the selected service duration. Existing starts, spacing, capacity, buffers, notice, and confirmed allocations remain intact. |
| 3 | Optional slogan uses existing description fields and appears below the business name inside the header. Service description inputs and public output are removed. Historical service descriptions remain stored and survive edits. Existing builder wording survives unrelated preparation. |
| 4 | Both service-specific action buttons open interactive panels without another service selection. Accepted quotes remain necessary for custom-price booking. Preview actions create no requests, holds, images, or payments. |
| 5 | Appointment panel retains two rows of seven rectangular dates, accessible availability states, theme, and remaining capacity. Time buttons have uniform dimensions. Panel-only responsive date sizing prevents narrow-screen text overlap. |
| 6 | Quote panel retains protected contact/address, challenge, rate-limit, and upload contracts. New submissions require one to three photos. Historical photo-free records remain readable. Exact success wording appears only after persisted server acceptance. |
| 7 | Reproduced the exact photo failure locally, added an unreliable-OCR guard, and retained contact-pattern rejection, orientation normalization, timeout/memory limits, secure re-encoding, and tenant isolation. See limitations below. |
| 8 | Shared preview/public renderer contains the approved header, serving ZIP, Services/cards, affirmative credentials, attribution, and legal links. Other standalone body sections are removed; underlying records remain stored. |

## Root causes

The previous scheduling implementation applied business-hour checks only to storefront fulfillment. Mobile availability deliberately bypassed them, and generated setup lists displayed configured starts without checking the selected service's entire duration. The new invariant applies inside the shared scheduling validator used by availability, admission, and quote conversion. Final confirmation continues to honor immutable accepted holds and historical commitments rather than retroactively changing existing appointments.

The exact photograph has EXIF orientation 6. Normalization and four OCR rotations already ran correctly. Sparse-text OCR returned low-confidence fragments (approximately 14–24 confidence), without a complete contact pattern; automatic page segmentation returned no text. The previous implementation treated absence of a contact-pattern match as a successful scan. The new guard prevents a substantial but consistently low-confidence OCR result from receiving a successful screening attestation. Existing timeout, engine-error, and memory-failure paths also remain fail closed.

The exact image now returns: “This image could not be checked reliably. Please upload a clearer business logo.” It is **not** rejected using the contact-information message, because the contact information was not confidently recognized. Confident printed/handwritten synthetic contact detections retain the owner's exact requested contact rejection message.

## Screening limits and resource evidence

The owner-authorized original was read locally, normalized in memory, and tested through the actual screening function. It was not copied into this repository, uploaded, or committed. Recognized contact text is not recorded. The diagnostic script masks all letters and digits.

The final exact-image scan took 6,823 ms and peaked at 241 MiB process RSS locally. All 16 existing synthetic screening fixtures passed: 14 prohibited examples were rejected and two legitimate text logos were accepted. The slowest synthetic scan took 3,769 ms, and the highest sampled process RSS was 237 MiB. The fixtures cover printed contact information, stylized/freehand digits, sideways images, transparent/inverted QR codes, and legitimate business text. These are local Windows measurements, not a claim of production Render measurements or guaranteed Linux memory headroom. The existing one-worker, 25-second timeout, 320 MiB admission threshold, and 480 MiB sampled ceiling remain unchanged. The complete local Next/OCR process in the successful synthetic browser upload/replacement workflow peaked at 223 MiB RSS. No dependencies, paid services, or infrastructure were added.

Reliable general handwriting recognition remains impractical with the current lightweight engine. Unreadable handwriting can also produce too little text for the guard, so this is not comprehensive image-content enforcement. Further recognition expansion was stopped. Complex legitimate artwork with consistently unreliable OCR may also require a clearer replacement; the two clean representative logos passed. Existing stored logos were not automatically rescanned or changed. Alternatives requiring owner approval include a manual logo-review queue or a separately evaluated handwriting-capable provider/model. Production OCR environment and live Render behavior could not be inspected without authorized Render access.

## Persistence and preservation

Inspected the existing Prisma schema, logical model, validation contracts, and historical migration boundaries. Existing `storefrontHours` JSON is reused as business hours for all service fulfillment. Existing description strings support an optional slogan and empty new service descriptions. No schema changes or migrations are required, and no production migration was executed.

Historical descriptions, gallery assets, testimonials, verified reviews, financial facts, appointments, and holds are not deleted or rewritten by this change. Tests use synthetic fixtures in memory, isolated sandbox storage, or disposable PostgreSQL. Bob's Burgers was not opened or modified. RF and RFL were not accessed or changed.

## Validation and evidence

Validation used the production build, mocked provider transport, and isolated synthetic data. Local evidence is under `artifacts/eight/` and `artifacts/eight-*.log`; these ignored artifacts are not source changes.

Mobile screenshots include approved body, header initials/logo, preview placeholder/logo, logo controls, marketplace card, appointment panels at 320/390/768 pixels, overlapping capacity counts, quote form, and persisted quote confirmation. The onboarding harness also captures Step 5 at mobile and desktop widths.

## Final scope audit

Every changed application hunk maps to corrections 1–8 or the explicitly approved quote-origin extension. Test changes configure required synthetic business hours/photos, update superseded mobile-hour expectations, and exercise the requested behavior. New diagnostic/acceptance harnesses and this report supply requested evidence. Existing palette arrays, lettering styles, marketing content outside correction 1, financial logic, database migrations, release configuration, authentication contracts, and Auto-Deploy configuration are unchanged.

All 39 files and the staged Git diff were reviewed against the authorized corrections. No unrelated changes were identified; `git diff --cached --check` passed. Exact inventory and validation totals follow below.

## Exact changed-file inventory

| File | Correction or validation scope |
| --- | --- |
| `app/api/core/route.ts` | 6 (approved quote origins) |
| `app/api/media/route.ts` | 6 (approved quote-photo origins) |
| `app/globals.css` | 3, 4, 5 |
| `app/sites/[slug]/page.tsx` | 4, 6 |
| `components/PlatformLanding.tsx` | 1 |
| `components/core/Builder.tsx` | 3, 8 |
| `components/core/GeneratedSchedule.tsx` | 2 |
| `components/core/ManagementForms.tsx` | 2, 3 |
| `components/core/Onboarding.tsx` | 3 |
| `components/core/QuoteRequestForm.tsx` | 4, 6 |
| `components/core/ServiceActions.tsx` | 4, 5, 6 |
| `components/core/SetupFields.tsx` | 2, 3 |
| `components/core/SiteCalendar.tsx` | 4, 5 |
| `components/core/SiteView.tsx` | 3, 4, 8 |
| `docs/EIGHT_TARGETED_CORRECTIONS.md` | Requested report and scope audit |
| `lib/core/availability.ts` | 2 |
| `lib/core/business.ts` | 2, 3, 8 |
| `lib/core/discovery-availability.ts` | 2 |
| `lib/core/http.ts` | 6 (approved quote origins) |
| `lib/core/logo-screening.ts` | 7 |
| `lib/core/onboarding.ts` | 2, 3 |
| `lib/core/quote-origin.ts` | 6 (approved quote origins) |
| `lib/core/quotes.ts` | 4, 6 |
| `lib/core/time.ts` | 2 |
| `lib/core/validation.ts` | 3 |
| `lib/domain/onboarding.ts` | 2, 3 |
| `scripts/eight-corrections-browser.mjs` | 1-8 acceptance |
| `scripts/eight-onboarding-browser.mjs` | 2, 3, 8 acceptance |
| `scripts/investigate-logo.ts` | 7 diagnostics |
| `scripts/isolated-regression.mjs` | Required isolated validation |
| `scripts/phase3-smoke.mjs` | 2, 8 synthetic fixtures |
| `tests/appointments.test.ts` | 2 fixtures |
| `tests/core.test.ts` | 2 fixtures |
| `tests/eight-corrections.test.ts` | 2, 3, 6 regressions |
| `tests/final-refinement.test.ts` | 2 expectations |
| `tests/free-quotes.test.ts` | 2, 6 fixtures and regressions |
| `tests/onboarding-repair.test.ts` | 2 expectations |
| `tests/onboarding.test.ts` | 2 fixtures |
| `tests/public-geography-fixture.ts` | 2 synthetic fixture hours |

## Validation results

| Check | Result |
| --- | --- |
| TypeScript | Passed (`eight-typecheck-final.log`). |
| Strict ESLint | Passed with zero warnings (`eight-lint-final.log`). |
| Prisma | Existing schema valid; validation-only loopback URL, no database connection. |
| Production build | Passed with Next.js 16.4.6, webpack. |
| Full application regression suite | 562/562 passed on final code (`eight-regressions-final-state.log`). |
| Final focused scheduling/quote/discovery regressions | 43/43 passed. |
| Disposable PostgreSQL website | 12/12 passed; historical financial hashes preserved. |
| Disposable PostgreSQL appointments | 20/20 passed. |
| Disposable PostgreSQL quotes | 20/20 passed, including new photo minimum and historical photo-free parsing. |
| Application HTTP workflow | Passed registration, verification, CSRF rejection, setup, publication, geography, upload, payment/confirmation mocks, and idempotency. |
| HTTP compatibility | Passed host/tenant restrictions, public pages, headers, indexing, and fail-closed routes. |
| PWA regressions | 38/38 PWA unit tests and responsive/install/offline/private-cache browser checks passed. No physical installation claim. |
| Focused browser | Passed 320/390/768-pixel appointment panels, text fit, uniform buttons, capacity 3/2/1, both fulfillment methods, service durations, actual persisted quote success, logo controls, header, marketplace, and preview zero mutations. |
| Accessibility | Zero violations in five focused public/panel scans and four onboarding Step 5 width scans using WCAG 2 A/AA and 2.1 AA tags. Automated checks do not establish exhaustive accessibility compliance. |
| New-business browser flow | Passed real local registration, verification, all six steps, optional empty slogan, service creation without description, sign-out/resume, required mobile hours, Step 5 filtering, preview, and publication. |
| Logo screening | Synthetic 16/16; exact original blocked as unreliable, not confidently recognized as contact information. |

The PostgreSQL test initially attempted an update to immutable quote identity. PostgreSQL correctly rejected it. The fixture was corrected to inspect the compatible historical record parser, and the suite passed. No database protection was weakened. An earlier browser run started while build artifacts were being finalized, and another timed out under concurrent test load; final runs against the completed build passed. Initial legacy scheduling expectations were updated only for the explicitly superseded mobile-hours rule.

## Mobile screenshots

Local artifacts (synthetic business only; not committed image assets):

- [Approved website body](../artifacts/eight/browser/approved-body-390.png)
- [Header with logo](../artifacts/eight/browser/header-logo-390.png)
- [Header with initials](../artifacts/eight/browser/header-initials-390.png)
- [Builder placeholder](../artifacts/eight/browser/preview-placeholder-390.png)
- [Builder logo](../artifacts/eight/browser/preview-logo-390.png)
- [Logo controls](../artifacts/eight/browser/logo-controls-390.png)
- [Marketplace card](../artifacts/eight/browser/marketplace-390.png)
- [320-pixel appointment panel](../artifacts/eight/browser/appointments-320.png)
- [Remaining capacities](../artifacts/eight/browser/capacity-390.png)
- [Quote form](../artifacts/eight/browser/quote-panel-390.png)
- [Persisted quote confirmation](../artifacts/eight/browser/quote-confirmation-390.png)
- [New-business Step 5](../artifacts/eight/onboarding/step-five-hours-390.png)

## Deployment

No authorized Render connection is available in this session. No production deployment, database operation, environment change, or Auto-Deploy configuration change was performed. The final reply supplies the pushed commit for manual deployment. Production OCR resource consumption, actual provider delivery, and physical-device verification remain deployment follow-up checks. The exact-image handwriting limitation above remains open; no additional recognition infrastructure was introduced.
