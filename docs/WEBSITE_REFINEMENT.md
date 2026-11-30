> Historical report for commit `9f5520d`. The current implementation and screening results are documented in [Final website refinements](FINAL_WEBSITE_REFINEMENTS.md).

# Website and daily scheduling refinement

## Implementation

Service cards use "Custom quote required." and "Request Free Quote," concise fulfillment indicators, and human-readable appointment durations. Booking and Checkout disclosures remain in place. The shared SiteView renderer serves previews and published websites.

The calendar requires a fulfillment choice for dual-method services before requesting times. It displays 14 square-cornered date cells in seven columns at mobile and desktop widths. Dates without remaining slots are disabled, retain accessible availability descriptions, and use grey backgrounds. Selected dates have a charcoal outline. Slot generation and admission still use the existing service-specific whole-duration, shared-capacity, notice, blocked-time, storefront, and geography rules.

Website content has an optional explicit logo media ID. Workers can upload, replace, remove, or explicitly choose a historical gallery image. Tenant validation, public media authorization, and orphan protection include the logo. Replacement and removal never delete media. Historical gallery and testimonial records remain stored; they are excluded from public content projections and rendering. Verified-booking reviews and moderation rules are unchanged.

The component reel offers ten differentiated colors. Existing indexed theme colors retain their original mapping. New selections store a separately validated curated color; page, trim, typography, and button settings remain independent. The dark component foreground remains unchanged. Legacy colors are never remapped.

Both schedules expose "Same hours for all selected days." New equal schedules start in shared mode; differing schedules start in individual mode. Changing differing schedules to shared mode requires explicit confirmation. Individual days retain independent appointment start, count, spacing, and storefront intervals. Multiple saved intervals remain editable. Storefront and generated appointment schedules remain separate. Compact time controls preserve midnight boundaries. Public hours group consecutive days with identical intervals, including closed days.

No Prisma schema migration, financial gate, reconciliation, authentication, review eligibility, existing appointment, private coordinate, travel limit, RF, or RFL changes are included.

## Logo screening assessment

No comprehensive automated image contact screening is claimed or implemented. The production dependencies provide image decoding and re-encoding through Sharp, but no OCR engine. Detecting phone numbers, email addresses, street addresses, and booking URLs in arbitrary logo pixels requires text recognition; regex checks on bytes or filenames do not establish the visible content. Applying the existing broad public-text regex to uncertain OCR output could incorrectly reject legitimate business names and ordinary logo text.

A QR decoder exists only as a development dependency for existing QR tests. Moving it to the production upload path would add a partial detector without covering the requested text categories. This release therefore takes the expressly permitted fallback: retain existing upload safeguards and reporting mechanisms, and document the limitation. No paid service, OCR runtime, new dependency, or expensive processing was introduced.

Uploads retain signature/MIME validation, a 5 MB limit, a 24-million-pixel decode limit, bounded concurrent processing, authorization and rate limits, image re-encoding, and metadata removal. Public instructions prohibit contact information, addresses, QR codes, and external booking instructions. The removal of explanatory upload prose does not remove these controls.

## Validation

Final results, changed-file inventory, screenshots, commit, and deployment status are recorded in the accompanying implementation report. Local browser tests use isolated synthetic businesses, loopback servers, sandbox providers, and external-network guards. PostgreSQL tests use a fresh disposable cluster and restricted role, never production credentials.

## Implementation report and inventory

| Files | Change |
| --- | --- |
| `app/globals.css` | Theme-aware duration/hours blocks, fixed calendar geometry/states, compact day selector, and narrow-preview date fit |
| `components/core/Builder.tsx` | Single optional logo, historical-image selection, testimonial removal, and differentiated component reel |
| `components/core/GeneratedSchedule.tsx` | Default shared-schedule option and compact days; independent daily start/count/spacing retained |
| `components/core/SetupFields.tsx` | Shared or individual storefront hours, explicit replacement confirmation, multiple intervals, and midnight support |
| `components/core/SiteCalendar.tsx` | Explicit dual fulfillment choice, disabled unavailable dates, MM/DD, and accessible availability descriptions |
| `components/core/SiteView.tsx` | Shared preview/public logo, concise service cards, human durations, grouped hours, and verified reviews |
| `lib/core/administration.ts` | Logo references protect assets from orphan cleanup |
| `lib/core/business.ts` | Tenant-scoped logo validation and immutable historical gallery/testimonial preservation during website autosave |
| `lib/core/discovery-contract.ts` | Explicit logo replaces gallery-first discovery image selection |
| `lib/core/media.ts` | Published explicit logo authorization |
| `lib/core/model.ts` | Optional JSON content logo and separate curated component color |
| `lib/core/public-geography.ts` | Actionable outside-area rejection; eligibility calculation unchanged |
| `lib/core/validation.ts` | Validate logo IDs and allowlisted component colors without remapping legacy theme indices |
| `lib/domain/website.ts` | Historical gallery/testimonials excluded from shared public projections |
| `lib/domain/website-presentation.ts` | Shared duration/fulfillment labels, grouped hours, and curated component palette |
| `tests/website-builder.test.ts` | Real upload, tenant isolation, publication, replacement/removal, and historical-record retention regression |
| `tests/website-refinement.test.ts` | Presentation, theme compatibility/contrast, grouped hours, and irregular schedule regression tests |
| `scripts/website-refinement-browser.mjs` | Local browser, HTTP-backed synthetic booking, daily scheduling, accessibility, and screenshot acceptance |
| `docs/WEBSITE_REFINEMENT.md` | Implementation, screening evaluation, preservation notes, inventory, and validation report |

## Validation results

- TypeScript and strict ESLint: passed, no warnings.
- Prisma schema validation and client generation: passed; no schema or migration changes.
- Production webpack build: passed.
- Full TypeScript regression suite: 545 cases; initial run passed 543 and found two assertions tied to the previous geography rejection wording. The established wording was restored with actionable guidance appended; all 32 geography tests then passed. No other regression failures occurred. Six additional presentation/contrast tests passed.
- Focused website/logo/presentation run: 16 passed before the additional contrast case; final presentation run: 6 passed.
- PostgreSQL 17: all 11 website cases passed with 15 historical migrations, restricted application role, nonce and cluster identity checks, and successful owned-cluster cleanup. This includes actual re-encoded logo media, tenant isolation, replacement/removal, and history preservation.
- Existing HTTP/security and application smoke suites: passed against local production servers, with sandbox provider transport and no production database access.
- PWA installation regression cases: 38 passed. Chromium PWA acceptance passed with no manifest, installation, console, or responsive errors.
- Website browser acceptance: 320/390/768/1280 pixels for preview and published rendering, plus individual scheduling. Nine axe scans found zero violations; no page errors. Tests exercise persisted logo upload/replacement/removal, selected color persistence, exact 14-cell/seven-column geometry, unavailable and actually fully booked dates, service-specific remaining slots, explicit fulfillment, grouped hours, and independent daily settings. Final screenshots are under `artifacts/website-refinement/browser/`.
- All ten new component colors, all ten page colors, and all ten trim colors pass WCAG 4.5:1 foreground contrast checks. Existing theme mappings have exact-value regression assertions.

The Windows sandbox initially prevented Node/tsx from reading OS user information. The regression suite was rerun with the approved local execution permissions. Some early browser fixture assertions required synchronization or explicit service selection; the final harness checks persisted results rather than relying on stale status text or random offering order.

## Deployment and remaining limits

The owner authorized committing and pushing to remote main. Delivery supplies the exact resulting commit. Remote main matched the starting checkout before this work; pushes use a normal fast-forward and never force.

No authorized Render connector or Render credential was available in this session. Deploy the delivered commit manually using the existing JobFray Render service and its existing build/start configuration. No production migration is required. Production deployment and new physical-device verification are not claimed.

Automated OCR/contact-information and QR image screening remains the documented limitation above. Existing reporting and upload protections remain available. No RF/RFL service or financial configuration was modified.
