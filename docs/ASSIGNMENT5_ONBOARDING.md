# Assignment 5: guided business website setup

Local implementation only. This document does not authorize deployment, publication gate changes or payment activation.

## Branding checkpoint

The approved Assignment 4/4A/4B/4C implementation was reviewed against its recorded SHA-256 inventories and browser evidence and committed locally as `a7e0aaa03ff90c832a91484bbc5757c3eccdc524` (23 files). Physical-device and deployed acceptance were not claimed. The pre-existing `scripts/http-smoke.mjs` line-ending discrepancy remains normalized-equivalent and excluded.

## Reused architecture

- One account/registration/email-verification/session implementation. Entry context is optional account metadata; password replacement, token binding, session revocation and verified-account protections are unchanged.
- One business, resource, offering, website content and publication system. Guided preparation calls `saveProfile`, `saveResource`, `saveOffering` and `autosave` inside one encompassing repository transaction.
- Existing four-mode validators, resource scheduling, capacity checks, private media upload, curated themes, genuine-testimonial attestation, optimistic `DraftSaver`, public projection and publication readiness checks.
- Existing dashboard editing, availability exceptions, blocked periods, QR/sharing and notification controls.

## Owner journey

1. Choose Start a Business, Get Your Business Online or Grow Your Business. One registration form stores the selected context on the unverified account; verified ownership retains it across fresh tabs and sessions.
2. Your business: name, free subdomain, category, description and business contact details. Account identity and business contact details are distinguished. Availability checks disclose only availability and are authenticated/rate limited; the address is claimed only when the business draft is created.
3. Your first offering: Service, Rental, Quote or Reservation; applicable pricing questions only.
4. Your customers: multiple supported fulfillment selections. Services/quotes/reservations support visits and travel; rentals support delivery and pickup. Radius is shown only for mobile/delivery.
5. Your location: private operating address, city, ZIP and time zone. Publishing a visits/pickup address requires explicit consent. A mobile-only configuration cannot publish its base address even if a client submits `addressPublic=true`.
6. Your availability: days/hours, shared team/space/equipment capacity and mode-specific duration, buffers, notice or reservation settings. Quote requests skip this group because they reserve no capacity. Continue validates the complete answers and atomically creates/updates the first draft, offering and resource.
7. Your website: reuse the existing designer, with three color reels, three button styles, five lettering styles, headline/story, gallery and optional genuine testimonials. Mobile owners switch between a full-width editor and live preview. Saved/saving/error states and retry remain visible.
8. Review & publish: review the public location, contact-sharing boundary, subdomain, listing choice and saved/published state; explicitly acknowledge review. Existing publication checks run. Setup completion is recorded only after the saved website is actually published and passes readiness.

There are seven progress steps for scheduled offerings and six for quotes. Steps 3/4 above are offering/customer groups, not separate registration systems. Back/Continue saves progress. Incomplete answers remain drafts, not completion. Fresh visits resume an incomplete guided setup, including after a business draft exists. Owners can save and return to the ordinary dashboard and later use its Resume control.

## Persistence and concurrency

No Prisma schema or migration changes. `Account.onboarding` is an optional, versioned JSON document member in the existing `JfAccount.document` aggregate, with bounded partial answers, revision, stable owned business/resource/offering identifiers and nullable completion time. Existing indexed ID/email projections and SQL constraints remain unchanged. Legacy accounts without metadata remain readable.

Progress is authenticated and private. Clients may save answers/revisions, never business ownership IDs or completion timestamps. Stored-document validation rejects malformed/unsupported metadata. Account locking plus revision compare-and-swap protects competing saves and preparation. Tenant-scoped existing mutation contracts protect resources and offerings; preparation rolls back atomically. Repeated preparation uses the recorded IDs and does not duplicate records. Existing `DraftSaver` handles serial writes, retries, lost acknowledgements and conflicting tabs. Unsaved changes warn before leaving; hidden-page saving uses bounded keepalive requests. A sudden browser/process loss before a save acknowledgement cannot guarantee preservation of the last keystroke.

Rollback compatibility: the previous application ignores this optional JSON member; it requires no database rollback. New guided drafts do not alter immutable requests, financial snapshots, events or audit history.

## Boundaries and remaining capabilities

- No card or Stripe connection is required to create/design/publish a website under the existing controls. Existing customer payment behavior and $2–$5 fee disclosures remain unchanged. Live provider/payment acceptance and public activation remain separate release work.
- Remote/online service and shipping identifiers are typed future choices, disabled in the interface and rejected by the operational contract. Product mode, Connect, tax and the proposed $1 policy are absent.
- Existing capacity pools are supported; no new employee assignment model was invented. Availability exceptions and additional offerings/modes remain in the existing dashboard.
- Free JobFray subdomains are supported. No implemented owner custom-domain management workflow was found to preserve or extend; no new custom-domain feature is claimed.
- No RF/RFL, production database, environment, maintenance, launch, financial-provider, dependency, schema or migration changes.

## Validation commands and evidence

All provider interactions use injected mocks or the local sandbox. Database tests provision a new loopback-only PostgreSQL 17 cluster with empty storage, unique credentials, verified system identity and nonce, restricted application grants and owned cleanup. They never accept an existing application URL. Prisma's native engine is isolated by PostgreSQL identity/permissions, not claimed to be intercepted by a JavaScript network guard.

- `npm.cmd run typecheck`
- `npm.cmd run lint` (zero warnings permitted)
- `node --import ./scripts/verification-network-guard.mjs --import tsx --test tests/*.test.ts`
- `node --test tests/*.test.mjs`
- `node scripts/onboarding-postgres.mjs`
- `npm.cmd run schema:validate` with a synthetic loopback-port-9 URL; no database connection
- `npm.cmd run build` with scrubbed environment
- `node --import ./scripts/verification-network-guard.mjs scripts/current-http-smoke.mjs`
- `node --import ./scripts/verification-network-guard.mjs scripts/phase3-smoke.mjs`
- `node --import ./scripts/verification-network-guard.mjs scripts/onboarding-browser.mjs`
- `node --import ./scripts/verification-network-guard.mjs scripts/branding-browser.mjs`
- `node scripts/pwa-visibility-browser.mjs`
- `node --import ./scripts/verification-network-guard.mjs scripts/pwa-browser.mjs`
- `git diff --check`

`current-http-smoke.mjs` retains the established HTTP ingress/spoofing/security/fees assertions while adapting only the approved How It Works redirect and renamed search label; the original smoke source stays untouched. Browser scripts exercise actual local app routes and synthetic accounts; the PWA protected-shell suite separately uses mocked authentication. No physical-device delivery or production behavior is implied.

Local evidence lives in ignored `artifacts/onboarding-5/`, `artifacts/assignment5-tests.log`, `artifacts/branding-4c/` and `artifacts/pwa/`. Browser screenshots contain synthetic businesses only.

Final local results: TypeScript zero errors; full ESLint zero errors/warnings; 301 TypeScript regression cases passed (including 19 new onboarding cases), zero failures/skips; 38 PWA JavaScript cases passed, zero failures/skips; all 19 onboarding cases additionally passed against PostgreSQL 17 with all seven committed migrations and restricted credentials. Disposable storage was removed. Prisma validation and the optimized production build passed. Current-contract HTTP/security and full existing mock application smoke passed. Guided browser acceptance passed nine workflow groups and 24 axe scans across 320/390/768/1280px with zero violations and 12 actual screenshots. Approved-branding browser acceptance passed 30 axe scans with zero violations. PWA protected-shell visibility passed 33 checks; real local Chromium installation eligibility reported no manifest/installability errors. Keyboard field order, mobile preview switching, registration verification, saved-step resume, publication consent and per-offering conditional fields were exercised in the actual local application. Physical-device and deployed behavior remain unverified in this assignment.

The browser run identified and corrected 320px designer overflow, fresh-load resume after draft creation, and gallery saving/error visibility. Existing authentication/financial behavior was not changed to address these presentation/lifecycle defects.

## Exact Assignment 5 file inventory

| File | Change |
| --- | --- |
| `app/api/core/route.ts` | Authenticated progress/preparation/completion and rate-limited address availability |
| `app/globals.css` | Owner setup/progress styles and constrained full-width mobile designer |
| `app/register/page.tsx` | Pass validated entry context to the single registration form |
| `components/core/AuthForm.tsx` | Submit the selected context with registration |
| `components/core/Builder.tsx` | Mobile preview switch and clear gallery autosave/error state |
| `components/core/Dashboard.tsx` | Incomplete setup resume and explicit saved/published state |
| `components/core/ManagementForms.tsx` | Per-offering conditional radius, price and reservation questions |
| `components/core/Onboarding.tsx` (new) | Sequential guided owner interface |
| `components/core/api.ts` | Bounded keepalive for progress saves |
| `lib/core/business.ts` | Private owner workspace includes progress metadata |
| `lib/core/documents.ts` | Optional stored progress validation |
| `lib/core/model.ts` | Optional typed account metadata |
| `lib/core/onboarding.ts` (new) | Scoped CAS progress, atomic preparation and publication completion |
| `lib/core/security.ts` | Durable registration context without credential-policy changes |
| `lib/domain/onboarding.ts` (new) | Bounded progress and existing-contract conversion |
| `scripts/current-http-smoke.mjs` (new) | Preserve HTTP security assertions under approved branding redirects |
| `scripts/onboarding-browser.mjs` (new) | Actual synthetic guided browser/responsive/accessibility acceptance |
| `scripts/onboarding-postgres.mjs` (new) | Fresh identity/nonce-verified restricted PostgreSQL acceptance/cleanup |
| `tests/onboarding.test.ts` (new) | 19 onboarding, concurrency, privacy and isolation regressions |
| `docs/ASSIGNMENT5_ONBOARDING.md` (new) | Architecture, compatibility, boundaries, inventory and acceptance evidence |

Twenty Assignment 5 paths remain uncommitted. The separate, unchanged normalized-equivalent HTTP smoke discrepancy is not part of this inventory. No schema, migration, dependency or financial-service files changed.

## Assignment checklist mapping

| Task | Implementation evidence |
| --- | --- |
| 0 Branding | Independent approved-branding commit and existing acceptance inventories |
| 1 Architecture | Existing business/security/repository/designer contracts reused as above |
| 2 Registration | `security.ts`, `AuthForm.tsx`, registration route; three context regressions |
| 3 Progress | `domain/onboarding.ts`, `core/onboarding.ts`, `Onboarding.tsx`; persistence/CAS/resume tests |
| 4 Information/privacy | Conditional location controls; server privacy clamp; private/public address regressions |
| 5 Designer | Existing `Builder.tsx`; full-width mobile editor/preview; gallery save status |
| 6 Fulfillment | Existing `configuration`/`hours` validators; supported multiple methods and per-offering conditional controls |
| 7 Payment | Existing payment/publication boundaries preserved; no required Stripe onboarding |
| 8 Address/publication | Authenticated availability, review consent, actual publication before completion |
| 9 Returning owners | Automatic incomplete-setup resume, save/return, dashboard resume and existing management tabs |
| 10 Schema/safety | Optional validated JSON metadata; no SQL changes; isolated PostgreSQL acceptance |
| 11 Acceptance | Complete regression commands above; four-width browser, keyboard, axe and PWA checks |

Unchecked external gates in `RELEASE_CHECKLIST.md` are not changed by this local assignment.
