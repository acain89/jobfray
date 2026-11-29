# Visual website builder and simplified scheduling

## Confirmed rendering and state findings

Theme values were already bound to local state and saved. On mobile, the old edit/preview modes hid the canvas while controls were used; card corners were fixed rather than theme-driven, and platform typography could override worker lettering. Desktop font stacks could also converge to the same generic font on a device. The frame is now always present, all component shapes and heading typography honor the theme, and five distinct tracking/leading/weight presets retain visible differences when font fallbacks apply. The existing theme indices and choices remain unchanged.

The old preview omitted the actual appointment calendar and genuine review data. Both draft and published views now use the same public-safe rendering/data projection. Preview time selection remains interactive and cannot create a transaction; saved scheduling changes invalidate the preview calendar snapshot. Storefront hours use unambiguous text separators, and public timezone labels are familiar names. Published worker pages previously inherited platform account navigation and a footer absent from the preview. A proxy-owned, overwritten request marker now gives canonical worker pages the same standalone website canvas, retaining JobFray attribution and legal links. Platform and booking pages retain their existing shell; caller-supplied markers cannot hide it.

## Implementation

The website builder now keeps the actual customer-facing SiteView visible in a bordered, independently scrollable browser frame. Its personalized URL appears above the canvas, and customization controls appear below it. The preview uses current local design state; publication uses the saved published design. Theme choices immediately change page, component, trim, button/box, and font styling. Mobile editor/preview hiding, fixed card corners, and inherited platform typography were removed from this experience. The three ten-color reels, three shapes, five lettering styles, gallery, genuine testimonials, verified reviews, declarations, and attribution remain.

Draft and published sites also share the same safe public-content projection, including actual verified-booking reviews. Unfinished or known legacy placeholder testimonials are not rendered as genuine content. Any design/content edit clears the final review confirmation.

The shared SiteCalendar displays 14 actual local dates and service-specific availability. Both preview and public calendars call the same read-only server projection and eligibility engine. Draft calendars require the authenticated tenant owner. Public calendars require an active published business and service. Preview actions create no requests, quotes, holds, appointments, or payments. Calendar API requests remain same-origin on canonical tenant subdomains. Each fourteen-day request atomically consumes fourteen units of the existing slot-request budget.

New onboarding configurations use selected days, a first appointment time, appointment count, and spacing to generate starts. Shared schedules are the default, with an explicit individual-day option. Compact hour/minute/AM-PM controls replace full-day increment dropdowns. Service durations use hours and minutes and represent the whole job commitment; new scheduling buffers are zero. Capacity and advance notice are business-wide. Storefront opening hours remain separate and conditional. On narrow screens, the opening and closing controls stack beneath each day so selected values remain readable; hour/minute duration controls stay together. A storefront booking must fit its full duration inside those hours. Dates and individual periods can be blocked, with explicit handling of repeated daylight-saving times.

Availability and checkout enforce generated start membership, service duration, notice, blocked periods, timezone boundaries, storefront hours, and capacity over the entire occupied interval. Existing tenant-lock serialization, holds, expiration, payment confirmation, reconciliation, and appointment lifecycle controls remain. Legacy service obligations on other resources are projected into the shared capacity calculation in memory, without altering their stored resource IDs or timestamps. Public discovery uses that same projection. New generated schedules use the first occurrence of a repeated clock time, so fall-back daylight saving does not silently add starts beyond the configured count; nonexistent local times are not offered. Legacy interval schedules retain their existing occurrence behavior. A forged off-grid start cannot bypass the calendar. Historical allocations, confirmed appointments, receipt capabilities, and accepted quote/payment records are not rewritten by schedule edits.

Location configuration remains on Step 3. New businesses choose one private operating location and one maximum travel radius; the server calculates safe advertised coverage at a ZIP anchor using the existing one-mile uncertainty reserve, 0.01-mile margin, and distance/certification rules. Workers review the resulting public projection before continuing. Inputs and operational limits are bound to the confirmation fingerprint. Private edits do not automatically move a confirmed anchor. No private point is used as the public discovery anchor. Very short limits fail with a correction on Step 3. The builder no longer asks for another public ZIP or per-service public radius. Later service-area confirmation in the dashboard has no secondary geographic input fields and retains the stable confirmed anchor.

The acquisition page now uses the five approved bullets followed by a charcoal personalized-address block, without the redundant setup disclaimer. The remaining approved marketing copy and palette are preserved.

## Compatibility and schema implications

There is no SQL or Prisma migration, no dependency addition, and no new infrastructure. Existing JfAccount, JfBusiness, and JfResource JSON documents support the additive strictly validated fields:

- `Hours.appointments`: optional version 1 object containing weekly `{first, count, spacing}` integer values and business-wide `noticeMinutes`.
- `Business.schedulingLegacy`: optional private adoption timestamp and original per-service duration, buffer, notice, and resource-reference facts.
- `Business.schedulingResourceId`: optional tenant-owned shared capacity resource; `maximumTravelMiles`: optional validated business operational maximum.
- Onboarding draft `schedule.travelRadius` and server-owned `locationConfirmation` fingerprint/timestamp.

Capacity remains the existing schema-aligned integer column; durations remain integer minutes. Existing hours, multiple intervals, individual service limits, and certifications remain compatible. Existing drafts must explicitly adopt generated starts and explicitly confirm replacement geographic configuration. Their previous scheduling answers are retained in private `legacyDraft` history. Existing confirmed and active held allocations remain intact, and capacity cannot be reduced below promised obligations. Dashboard editing preserves the adopted model rather than stripping it back to legacy hours. Published legacy businesses can cancel a proposed transition without any write, or explicitly confirm a reviewed schedule and total service durations. Adoption creates a new shared resource, retains the old resources, archives original service scheduling facts, and leaves the published design and geographic certification unchanged. Existing active holds can still settle on their original allocations.

Historical mixed-mode listings and service commitments longer than 24 hours require explicit individual review before adoption of this same-day service model. They are never silently converted or cancelled. Newly written appointment documents require a reader that understands `Hours.appointments`; rollback must retain that reader contract.

Historical migrations and checksums, financial gates and reconciliation, Checkout restrictions, indexing restrictions, retention restrictions, auto-deploy restrictions, production credentials, authentication, tenant isolation, canonical routing, and RF/RFL are unchanged.

## Validation

Validated November 29, 2026, against the final implementation:

| Check | Result |
| --- | --- |
| TypeScript; strict ESLint (`--max-warnings=0`) | Passed |
| Prisma validation | Passed; schema unchanged |
| Complete application regressions | 544 passed, zero failed or skipped |
| Complete PWA unit regressions | 38 passed |
| Disposable PostgreSQL acceptance | 57 onboarding + 20 appointment + 19 discovery = 96 passed |
| Production webpack build | Passed, including TypeScript and page generation |
| Current, legacy, canonical HTTP; application smoke | Passed |
| Numeric input desktop and mobile touch | Passed: zero focus/blur, nonzero retention, decimal precision, keyboards, no empty writes |
| PWA visibility and browser regressions | Passed: 33 visibility checks, manifest/chrome, installability, standalone behavior, offline privacy |
| Onboarding, dashboard, discovery, public, and marketing browser accessibility | 122 WCAG A/AA scans, zero violations, zero page errors |

All three fulfillment combinations completed six steps, builder entry, autosave/reload, publication, canonical-host HTTP, QR, privacy, and preview/published calendar parity. Existing Step 5 drafts resumed with direct earlier-step correction and explicit adoption that preserves multiple-interval history. Published legacy businesses could cancel without a write, or confirm total-duration adoption while retaining old resources and active payment settlement. Tests exercised whole-duration concurrent capacity, differing durations, notice, storefront closing boundaries, invalid counts/spacing, noon/midnight, DST, blocked periods, immutable appointments, and shared/individual schedules.

Browser acceptance verified all 30 color selections across three reels, all three shapes, and all five lettering styles. The actual public calendar carried a chosen date/start into booking, rechecked eligibility, and created no hold from navigation. Proxy-owned standalone website rendering matched the preview canvas; spoofing the worker-site marker could not remove the platform shell. Storefront time controls remained readable and all pages avoided horizontal overflow at 320, 390, 768, and 1280 pixels.

PostgreSQL used disposable nonce-owned loopback clusters and restricted application roles. Historical financial hashes, immutable records, and migration boundaries were verified; all owned clusters were stopped and temporary storage removed. External providers were mocked in local authenticated acceptance. These tests do not substitute for real-provider acceptance after deployment.

Initial Windows builds hit insufficient paging space (error 1455). The owner stopped OneDrive, restoring about 4.3 GB of available commit space; the final standard build and complete browser release pass then succeeded. Temporary compiler overrides were removed. No production configuration or unrelated application was changed, and OneDrive was left stopped.

### Browser screenshots

Actual browser renders are in `artifacts/visual-builder/browser/`, with mobile `-390.png` and desktop `-1280.png` variants for each of these nine scenes (18 images):

| File stem | Contents |
| --- | --- |
| `worker-acquisition` | Approved five bullets and personalized URL block |
| `business` | Onboarding Step 1 |
| `services` | Total duration in hours/minutes, pricing, and fulfillment |
| `location` | One travel maximum and confirmed safe public area |
| `declarations` | Required declarations |
| `generated-schedule` | Generated starts, shared schedule, capacity, notice, and separate storefront hours |
| `builder-alternate` | Clear lettering, square shapes, and black trim |
| `builder` | Editorial lettering, rounded shapes, and navy trim |
| `published-calendar` | Published website and actual fourteen-day customer calendar |

Screenshots are local synthetic acceptance evidence delivered with the handoff, not physical-device captures or production-account screenshots. Machine-readable evidence is in `artifacts/overhaul-validation.json` and the corresponding browser `results.json` files. Additional public/marketing screenshots are in `artifacts/public-overhaul/browser/` and `artifacts/review3/visual/`.

## Deployment and remaining production checks

The validated implementation is prepared for commit and push to main; the exact resulting SHA is supplied in the handoff. Without an authorized Render session, deployment remains manual; no production migration is needed. After deploying that exact commit:

1. Use the existing authorized synthetic account/session associated with helpdesk@rentfray.com to verify real-provider Step 3 location confirmation, existing-draft recovery, all six steps, publication, and canonical subdomain access. Do not reset its password or alter the owner's personal business draft.
2. Verify the calendar on the canonical subdomain, customer booking holds with different durations, shared business capacity, storefront closing boundaries, and actual configured business timezone. Keep existing Checkout gates in force.
3. Recheck design changes after autosave/reload and publication on a physical phone, including independently scrolling preview and all customization controls.
4. Repeat the public production acceptance script after deployment. The read-only pre-deployment baseline on November 29, 2026, at 22:04 UTC passed: ZIP 77575, 78701, 10001, whitespace-normalized 77575, and a deliberately unmatched search all returned HTTP 200 with the correct zero-result message and no system error. The manifest returned charcoal theme, soft-white background, and no-store caching. This checks the previously deployed commit, not the new implementation, and does not establish the historical provider-specific failure's cause.

## Exact changed-file inventory

- `app/api/core/route.ts`
- `app/for-businesses/page.tsx`
- `app/globals.css`
- `app/layout.tsx`
- `app/request/[slug]/[offeringId]/page.tsx`
- `components/core/Builder.tsx`
- `components/core/Dashboard.tsx`
- `components/core/GeneratedSchedule.tsx`
- `components/core/ManagementForms.tsx`
- `components/core/Onboarding.tsx`
- `components/core/PublicGeography.tsx`
- `components/core/RequestForm.tsx`
- `components/core/ScheduleInputs.tsx`
- `components/core/SetupFields.tsx`
- `components/core/SiteCalendar.tsx`
- `components/core/SiteView.tsx`
- `docs/VISUAL_BUILDER_OVERHAUL.md`
- `lib/core/appointment-capacity.ts`
- `lib/core/appointments.ts`
- `lib/core/availability.ts`
- `lib/core/booking.ts`
- `lib/core/business.ts`
- `lib/core/discovery-availability.ts`
- `lib/core/discovery.ts`
- `lib/core/documents.ts`
- `lib/core/geography-management.ts`
- `lib/core/model.ts`
- `lib/core/onboarding-location.ts`
- `lib/core/onboarding.ts`
- `lib/core/security.ts`
- `lib/core/site-calendar.ts`
- `lib/core/time.ts`
- `lib/core/validation.ts`
- `lib/domain/onboarding.ts`
- `lib/domain/website.ts`
- `proxy.ts`
- `scripts/onboarding-browser.mjs`
- `scripts/review3-visual-browser.mjs`
- `scripts/worker-dashboard-browser.mjs`
- `tests/appointments.test.ts`
- `tests/discovery.test.ts`
- `tests/onboarding-repair.test.ts`
- `tests/onboarding.test.ts`
- `tests/public-experience.test.ts`
