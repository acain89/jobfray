# Onboarding repair and visual refinement

## Root causes

- Business-information Continue previously checked only slug availability. Phone validation was deferred to `profile()` during availability preparation, so a normal US number entered on Step 1 failed on Step 5. Partial draft autosave intentionally permits incomplete contact information; it must not be confused with completed-step validation.
- Opening time used a native time input; closing time used a manually edited text input. Every keystroke was immediately converted to minutes. Incomplete or malformed closing text produced `NaN`, and clearing an opening control could turn it into midnight. Rendering those values produced `NaN:NaN`. JSON serialization converts non-finite numbers to null, which the server schedule validator correctly rejected, leaving the client unsaved.
- Preparation validates and writes the entire business atomically. Its earlier-step errors had no correction link. The private account draft, optimistic revision contract, and previously valid saved schedule remained intact; deleting the owner's draft is unnecessary.
- The header always offered Sign in, even for an authenticated worker. Weekly schedule editors also reduced legacy schedules to their first interval when saving management changes.

## Changes

- Common US phone formats normalize to E.164 at the shared server validation boundary. Explicit international E.164 numbers remain supported; ambiguous unprefixed international input is rejected. Telephone inputs use familiar examples and telephone keyboards. Public phone projections and abuse controls are unchanged.
- Shared completed-step validation runs before progression and again before preparation. Saved incomplete drafts remain permitted. Preparation errors detected in earlier answers provide a direct correction button without recreating the account or losing saved answers.
- Seven-day appointment schedules use matching AM/PM selectors, including noon and next-day midnight. Exact saved minute precision, multiple intervals, exceptions, blocked periods, timezone handling and existing appointment-capacity validation are preserved. Copying hours requires explicit action and leaves multi-interval days intact.
- Storefront businesses get separate optional `storefrontHours` in the existing validated Business JSON document and onboarding schedule. Appointment availability is never inferred from public opening hours. Mobile-only setup does not require storefront hours. Copying appointment hours to public hours is explicit.
- Shared before/after/notice settings are opt-in, persisted in the draft, checked for consistency on preparation, and confirm replacement of differing settings. Newly added services inherit an explicit shared choice. Per-service duration remains independent. Selectors include previously saved exact values.
- `NumericInput` handles both controlled onboarding fields and default-valued management forms. Focus clears zero locally, blur restores zero where valid, nonzero defaults survive, and empty/non-finite/out-of-range/unsupported-precision changes never reach owning change handlers. Native constraints and server numeric types remain in force.
- Charcoal primary actions and logo rendering, compact entry icons, restrained celadon, the two-line earnings statement, compact setup sections, and session-aware navigation refine the platform without altering worker-selected website themes or redesigning the builder.

## Persistence and isolation

No Prisma schema change or production migration is needed: the separate storefront meaning uses an additive optional field in existing validated JSON documents. Historical records without this field remain readable. All historical SQL migrations, financial reconciliation, public routing, privacy/tenant boundaries, Checkout/indexing gates, and RF/RFL are unchanged.

## Validation record

- Full final TypeScript application regressions: 521 passed; final focused boundary suite: 25 passed, including shared-setting inheritance and invalid-timezone rendering safeguards.
- PWA JavaScript regressions: 38 passed; protected-shell browser checks: 33 passed.
- Service-management browser suite: 20 accessibility scans, zero violations.
- Numeric component: desktop and mobile-touch Chromium contexts passed controlled/default values, zero focus/blur, nonzero preservation, supported decimal precision, numeric keyboards and absence of empty writes.
- HTTP acceptance and complete synthetic application smoke passed.
- Actual six-step journeys passed for combined, mobile-only and storefront-only businesses, including direct earlier-step correction of saved drafts, preserved multiple intervals, actual builder entry and publication. Shared-setting replacement was both declined and accepted explicitly. Copying hours preserved legacy intervals.
- Responsive browser acceptance: 28 accessibility scans across 320/390/768/1280px, zero violations, 14 screenshots. Mobile examples: `artifacts/onboarding-6/browser/business-390.png`, `services-390.png`, and `availability-390.png`.
- Disposable PostgreSQL 17: all 42 onboarding cases passed using restricted credentials, all 15 historical migrations, nonce/cluster identity checks and owned cleanup. Historical checksums, financial hashes and schema alignment passed. An earlier run hit its verification timeout during local resource contention; the isolated rerun passed.
- Prisma validation, TypeScript, strict ESLint and production build passed. Final-build HTTP acceptance and complete synthetic application smoke also passed.

Browser screenshots are actual rendered local application screenshots at mobile viewport width; they are not physical-device captures. Synthetic accounts and local mocked providers are used. No production owner draft has been read or modified during local acceptance.

## Deployment access

Deployment is authorized by the assignment, but this process has no Render credential and the browser connector is unavailable. Automatic approval review rejected inspecting the unrelated current Chrome page. An authorized JobFray Render window or secure deployment credential was requested. A Render integration was found and offered, but installation/connection is not confirmed. No deployment, release-gate change, or production migration has been performed during local validation.
