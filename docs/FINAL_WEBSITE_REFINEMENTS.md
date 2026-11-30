# Final website builder refinements

## Implementation

The logo editor has one upload input and explicit Upload Logo, Replace Logo, and Remove Logo controls. Historical gallery selection is removed. Gallery records and assets remain stored; no historical image becomes a logo automatically. Logo errors appear next to the logo controls, using the exact approved correction message.

A shared BusinessMark component places the logo at the upper-right of the website header and the prominent business name on the left. The business description follows below the header. Images use a fixed responsive container and object-fit containment to preserve aspect ratio without cropping. The builder shows "Your logo" before upload; published websites and marketplace cards use business initials. Preview updates follow successful upload, replacement, or removal immediately through local draft state. Existing themes and all customization controls remain unchanged.

## Automatic screening

Logo upload requests explicitly use the LOGO purpose. The server verifies ownership before processing, validates the file signature, MIME type, 5 MB size limit, and decode bounds, re-encodes the image, and removes metadata. Local OCR and QR decoding run before any media record or external storage asset is created. New and replacement logos use the same path. The logo assignment endpoint verifies the resulting server-owned screening metadata, so a worker cannot bypass screening by assigning an unchecked historical or service image.

The exact rejection is:

> Your logo contains contact information. Please remove it and upload a new image.

Screening uses pinned Tesseract.js 7, a bundled English language model, and the existing ZXing decoder moved to runtime dependencies. No image, OCR text, or customer data is sent to a recognition service. There are no runtime model downloads, paid services, new infrastructure, or employee-management features. The dependencies are required for the requested local OCR and QR capabilities. The implementation follows the [Tesseract worker API](https://github.com/naptha/tesseract.js/blob/master/docs/api.md) and local package paths.

Images are bounded to 1280 by 1280 pixels for screening. OCR checks four right-angle orientations, after EXIF orientation has been applied. Transparent images are checked on both light and dark backgrounds. QR checks include normal and inverted polarity. Detection requires complete contact patterns rather than rejecting ordinary short numbers or words such as Street in a business name. The worker is single-flight, is terminated after each scan, has a 25-second deadline, and fails closed on processing failure. Memory pressure gates reject a scan above a 320 MiB starting RSS or a sampled 480 MiB working RSS. These are processing safeguards, not a guarantee against every adversarial image.

Existing unscanned logo references remain stored. Public rendering uses initials until the worker explicitly replaces the image through screening. The private editor explains that transition. Historical gallery assets remain accessible to their owner and retain the existing retention protections. No existing owner draft was migrated or modified.

### Measured screening results

The final synthetic benchmark includes printed phone numbers, email addresses, addresses, URLs, booking instructions, handwriting-style phone/address text, individually drawn freehand digits, cursive address text, sideways and upside-down images, transparent white contact text, standard QR, and inverted sideways QR. All 14 prohibited fixtures were rejected. Both clean controls, Maple Street Studio and Route 66 Garden Care, were accepted.

Standalone Windows measurement: 36 to 1,767 ms per image; median 1,104 ms; maximum process RSS 262 MiB. The combined production Next/OCR process peaked at 296 MiB RSS while uploading and exercising the website. The five rejected HTTP upload cases took 95 to 2,984 ms. Its final profile is in `artifacts/final-refinement/browser/server-memory.json`. The existing [Render Starter plan maps to 0.5 CPU and 512 MB](https://render.com/docs/compute-plans). No plan change was made.

These measurements are local Windows results with synthetic fixtures, not a measurement on Render's half-CPU instance or a real-world handwriting accuracy estimate. Readable synthetic handwriting is detected, but faint, obscured, very small, highly stylized, non-English, or obfuscated contact details can be missed. The English OCR model and a finite pattern set cannot provide comprehensive contact-information screening. Real handwriting recall has not been established. The owner's actual photograph was not supplied, so that specific image has not been validated. Alternatives for stronger assurance are human review before publication or a separately approved handwriting-focused model/service and resource budget. Neither alternative was provisioned. Existing reporting mechanisms remain in place.

## Appointment rules and capacity

The prior physical-device selection cannot be determined from the review text, and Bob's Burgers was not opened or modified. Isolated reproduction confirms that late generated starts can be valid for Mobile fulfillment while Storefront fulfillment filters them out. Inspection found that storefront blocked intervals were not included in the shared storefront check; that omission is fixed.

All storefront intervals must contain the entire service duration. Closed days, opening/closing boundaries, gaps, exceptions, and storefront blocked intervals are enforced. Mobile fulfillment uses the independent generated schedule, notice, blocks, geographic checks, and capacity. The customer must choose a method for a combined service before the calendar fetches availability. Changing the method recomputes availability.

The same existing checkSchedule validator serves preview/public calendars, appointment selection, quote slots, quote conversion, review, and concurrency-safe booking admission. Payment confirmation fulfills the already-admitted immutable hold and its original timing; it does not reschedule a committed hold under subsequently changed worker settings. Existing confirmed and historical commitments remain intact. A dedicated quote regression rejects 3:15 PM to 5:15 PM under 9:00 AM to 5:00 PM hours, accepts and confirms 3:00 PM to 5:00 PM for a two-hour service, and preserves the $3 fee.

Remaining capacity uses the highest simultaneous occupancy anywhere in the entire occupied interval, including buffers and historical service allocations projected onto shared capacity. It counts confirmed allocations and unexpired holds, ignores released/expired allocations, uses half-open interval boundaries, and checks tenant/resource scope. It does not count only identical start times or sum disjoint appointments. Booking admission continues to use the existing transactional capacity assertion and tenant lock; the display never authorizes admission.

The server returns remaining units for each structurally eligible start. Multi-capacity time buttons show the real remaining count. Zero-capacity times are disabled. Structurally invalid storefront times are absent. Capacity-one time buttons omit counts. Calendar dates are disabled when no eligible positive-capacity start remains. Read-only refresh runs on date/method/service changes, visible-page polling, and focus/visibility changes, preserving the selected date while refreshing. No holds are created by browsing.

## Validation and preservation

- TypeScript, strict ESLint, Prisma validation, and Prisma client generation passed. The production webpack build passed without the earlier dynamic-model import warning.
- The complete regression run executed 556 cases: 555 passed immediately. Its one stale assertion expected a full calendar date to contain no structural starts. That assertion was updated to check positive remaining capacity, and all 19 discovery regressions then passed. A separate final run passed all 23 quote/capacity cases, including the new conversion-to-confirmation boundary case.
- Disposable PostgreSQL 17 acceptance covered all 12 website/media cases and 20 appointment cases, with restricted application roles, verified fresh cluster identity, all 15 migrations, historical boundary/hash protection, and owned-cluster cleanup. Final website test count and logs are recorded in `artifacts/website-7/postgres-results.json` and `artifacts/final-refinement-postgres-website.log`.
- HTTP compatibility and application smoke suites passed. A first shared-fixture application run had a connection reset; its rerun passed. Browser fixtures now use fresh independent storage directories, so they never open an existing local sandbox or production database.
- All 38 PWA installation regressions and Chromium PWA checks passed, with no manifest, installation, console, or responsive errors.
- The final website suite covers 320/390/768/1280 pixel preview/public rendering, inline upload rejection, logo replacement/removal, marketplace logos/initials, remaining counts 3/2/1, disabled capacity-one occupied times, cancellation restoration, mobile evenings, storefront filtering, and independent daily schedules. Its nine axe scans found zero violations and no page errors.
- Complete new combined, mobile-only, and storefront-only businesses passed all six onboarding steps, save/sign-out recovery, all 30 reel selections, three box/button styles, five lettering styles, preview, publication, geographic privacy, and public/preview parity. Those flows produced 30 clean accessibility scans. Focused incomplete-draft correction and published legacy schedule adoption also passed; four additional accessibility scans were clean. Earlier legacy selector assertions were updated for the current interval editor and explicit fulfillment selection.
- The schema is unchanged. No additive migration, production migration, financial gate, release gate, financial reconciliation, review eligibility, existing appointment, employee-management, RF, or RFL change was made. Bob's Burgers and its draft were not accessed or modified.

## Screenshots and artifacts

Requested mobile screenshots are under `artifacts/final-refinement/browser/`:

- `header-logo-390.png`, `header-initials-390.png`, and `preview-placeholder-390.png`.
- `logo-controls-empty-390.png`, `logo-controls-uploaded-390.png`, and `logo-screening-rejection-390.png`.
- `marketplace-logo-390.png` and `marketplace-initials-390.png`.
- `storefront-capacity-countdown-390.png`, `mobile-evening-availability-390.png`, and `single-capacity-disabled-times-390.png`.
- Full preview/public screenshots at all four tested widths, date-cell crops, and individual daily schedule controls.

Screening fixtures/results are in `artifacts/final-refinement/screening/`. Onboarding evidence is in `artifacts/final-refinement/onboarding-new-results.json`, `artifacts/final-refinement/onboarding-legacy-results.json`, and `artifacts/visual-builder/browser/`. Generated fixtures, screenshots, and synthetic persistence are ignored artifacts, not production content.

## Deployment

The validated source is committed and pushed normally to remote main; the delivery message supplies the exact commit. No authorized Render connector or Render credential is available in this session. Manual deployment of that exact commit is required using the existing JobFray Render configuration. No migration or gate change is required. Production deployment, Render-side performance, and new physical-device verification are not claimed.

## Exact source inventory

| File | Change |
| --- | --- |
| `app/api/media/route.ts` | Validate the explicit logo upload purpose. |
| `app/find/page.tsx` | Use shared logos or initials on discovery cards. |
| `app/globals.css` | Responsive header/logo containment and accessible capacity button styling. |
| `components/BusinessMark.tsx` | Shared logo, preview placeholder, and business initials. |
| `components/core/Builder.tsx` | Remove historical selection; add explicit logo controls and local rejection feedback. |
| `components/core/QuotePage.tsx` | Show authoritative multi-capacity counts in quote appointment options. |
| `components/core/RequestForm.tsx` | Require dual-fulfillment selection and show available counts. |
| `components/core/SiteCalendar.tsx` | Refresh server availability; show counts, disable full starts, and grey full dates. |
| `components/core/SiteView.tsx` | Header placement and description below the header. |
| `components/core/api.ts` | Send the explicit logo purpose without changing quote/photo contracts. |
| `docs/FINAL_WEBSITE_REFINEMENTS.md` | Implementation report, limitations, validation, artifacts, and exact inventory. |
| `docs/WEBSITE_REFINEMENT.md` | Mark the prior screening fallback report as historical. |
| `lib/core/availability.ts` | Return full-duration remaining capacity and optional disabled structural starts. |
| `lib/core/business.ts` | Require server-screened media for new logo assignments. |
| `lib/core/discovery-contract.ts` | Project only screened explicit logos. |
| `lib/core/logo-screening.ts` | Bounded local OCR, orientation/background handling, QR decoding, and conservative contact patterns. |
| `lib/core/media.ts` | Screen before persistence/storage; authorize only screened published logo media. |
| `lib/core/model.ts` | Optional JSON screening metadata; no schema migration. |
| `lib/core/remaining-capacity.ts` | Peak simultaneous occupancy across the complete half-open interval. |
| `lib/core/site-calendar.ts` | Expose authoritative capacity values and structural zero-capacity starts. |
| `lib/core/time.ts` | Enforce storefront blocked intervals in the shared schedule validator. |
| `lib/core/validation.ts` | Accept the optional content screening metadata, revalidated by the server. |
| `lib/domain/website.ts` | Use initials publicly for unscanned legacy logos. |
| `next.config.ts` | Keep local OCR/model/QR packages external to server bundles. |
| `package-lock.json` | Lock dependency versions and integrity. |
| `package.json` | Pin required local OCR/model and runtime QR dependencies. |
| `scripts/final-refinement-browser.mjs` | Logo, screening, marketplace, capacity, fulfillment, and mobile accessibility acceptance. |
| `scripts/isolated-local-server.mjs` | Fresh browser fixture storage that never opens an existing draft. |
| `scripts/logo-screening-benchmark.ts` | Printed, freehand, cursive, rotated, transparent, QR, and clean-control benchmarks. |
| `scripts/logo-screening-memory.mjs` | Sandbox-only combined server/OCR RSS profiler. |
| `scripts/onboarding-browser.mjs` | Current shared-hours selectors, explicit service selection, and targeted legacy recovery. |
| `tests/appointments.test.ts` | Assert available capacity rather than absence of disabled starts. |
| `tests/discovery.test.ts` | Preserve legacy allocation exclusion with the new calendar response. |
| `tests/final-refinement.test.ts` | Whole-duration capacity, storefront boundaries, expiry, and concurrency regressions. |
| `tests/free-quotes.test.ts` | Quote boundary enforcement through final confirmation. |
| `tests/website-builder.test.ts` | Screened uploads, replacement, rejection before storage, and unchecked-media bypass protection. |
| `types/tesseract-data.d.ts` | Types for the bundled English model. |

Total: 37 source, test, configuration, and report files. Generated artifacts are ignored and are listed separately above.
