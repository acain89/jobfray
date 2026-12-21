# December 20 premium UI and directory refinement

Baseline: `80c7e76bb4e0b92ca35cf8440bc9c049c0db7676`.

Status: local implementation and validation are complete; the owner has approved release preparation and a push to production main. The release-preparation section below supersedes historical uncommitted-status checkpoints. Manual Render deployment has not been performed. Linux/Render and real-device production acceptance remain outstanding.


## Approved release preparation and manual deployment

This section records the subsequent owner-approved commit/push assignment. Earlier statements that changes were uncommitted describe the validation handoff, not the final release-preparation status. The requested release commit message is `Modernize JobFray UI, categorized directory, and logo processing`; its exact SHA is supplied in the completion response and Git history rather than embedded in its own commit.

### Integration and final audit

The fetched production `origin/main` is `80c7e76bb4e0b92ca35cf8440bc9c049c0db7676`, exactly the validated worktree HEAD. There are no intervening or divergent upstream commits to merge, and no unrelated upstream changes to overwrite. The approved commit can be pushed directly as a normal fast-forward to `refs/heads/main`; a non-fast-forward rejection must never be bypassed. A final remote check precedes that push. The original checkout's local `main` branch and unrelated modifications are left untouched; remote production main is the integration target.

The final candidate consists of the 75 explicitly inventoried source, test, harness and report paths. Generated artifacts, screenshots, local fixture state, credentials, environment files and original photographs are excluded from staging. Artifact directories remain ignored. Candidate credential-pattern scanning found no matches. Private media binaries and real customer records are not part of this change. Public projections, tenant ownership, strict request/document validation, CSRF/origin enforcement, financial history, parameterized directory queries, and isolated fail-closed OCR safeguards were reviewed. No additional security defect requiring code changes was identified in this final review. Pattern scanning and source review are bounded checks, not proof that every possible vulnerability is absent.

Previously successful regression, native PostgreSQL, TypeScript, strict ESLint, Prisma, build, HTTP, browser and accessibility results above are reused. Release preparation changes this report only, so those application results are not invalidated and were not unnecessarily repeated. Final staging/diff, credential-pattern, migration checksum and upstream integration checks are separate release checks. Local audit evidence is at `artifacts/premium-dec20/release-preparation-audit.json` and is intentionally excluded from the commit.

### Schema, migrations and deployment compatibility

- **No new migration or backfill is required by this release.** Both Prisma schema files and all existing migration SQL are unchanged. All 15 saved migration SHA-256 checksums still match byte-for-byte; existing Windows checkout line endings were not rewritten.
- Categories use existing business/category and JSON fields. Historical category strings remain readable and display in Other until an owner explicitly selects a controlled category. New publication requires a valid selection. Do not bulk-rewrite production categories or geography records for this release.
- Website palette expansion uses existing JSON theme fields. Historical component colors remain accepted. Job archives use existing tenant-scoped `JfOperation` rows, string `kind`, and strict application validation; no SQL enum, new column, table, index, permission or extension is added. Archives preserve request, allocation, financial and audit history.
- Service-area saves use the existing geography-v2 schema and immediate triggers in one atomic transaction. This release assumes the baseline schema is current through `20261128000500_public_geography_v2`. Native disposable PostgreSQL tests exercised all 15 migrations, archive behavior, service-area increases/decreases, rollback and schema parity with restricted application roles.
- **Actual production migration-ledger state was not inspected.** Static compatibility and isolated acceptance do not verify a live database. Before manual deployment, the authorized operator must confirm the target already has the baseline migrations and no failed/divergent ledger entries. If not, stop this release and arrange separately authorized migration review, verified backup/restore readiness, correct migration-role privileges and additive forward migration. Do not run migrations, seed, reset or db push as part of this UI-release preparation.
- **Application rollback requires care despite unchanged SQL schema.** After owners save new palette indices 10-19 or new component colors, the older baseline validator may reject those JSON documents. Old code also does not implement the new archive presentation. Do not assume a blind rollback to the previous application is safe after writes. Prefer a reviewed forward correction or an explicitly verified compatible application rollback; preserve the current database and all historical records. No destructive SQL rollback or data-rewriting downgrade is supplied.

### Manual Render deployment procedure

1. Use the exact pushed release SHA from the completion response. Confirm it is production `main` and that the manual deployment selects that exact SHA; do not substitute an unchecked later main commit.
2. Leave the current Render service, environment variables, payment/release gates, provider settings and Auto-Deploy setting unchanged. Pushing is authorized; deployment is a manual owner action. No Render or infrastructure operation was performed in this assignment.
3. Confirm baseline database compatibility as described above using the established separately authorized operational procedure. This release introduces no migration to apply. If the existing pipeline contains migration deployment, establish its expected no-op status against the approved target before allowing it to run; an unexpected pending migration is a stop condition.
4. Use the existing locked dependencies and build/start configuration. The application build remains `npm run build` (webpack); the existing install/client-generation steps remain applicable. Do not deploy Windows `.next` output or ignored local fixtures. Ensure the Linux build includes `scripts/logo-screening-child.cjs`, `lib/core/logo-screening-engine.cjs`, the bundled `4.0.0_best_int/eng.traineddata.gz` and Tesseract WASM files; the local production trace contains them. No dependency or memory-plan setting change is required by this release.
5. Manually deploy the exact commit, then confirm the deployment reports that SHA and `/api/health` succeeds. Evaluate readiness only under existing authorized gates; do not enable a gate or call a financial/provider test merely to turn readiness green. Stop acceptance if the service cannot start, private data becomes public, or memory/screening failures recur.
6. Run the owner-approved production acceptance below. Keep live payments, refunds, environment changes and production-data corrections outside this assignment. If acceptance fails, preserve sanitized evidence and use reviewed forward repair or a compatible application rollback; never reset or rewrite production records.

### Remaining production acceptance requirements

- Verify the actual Linux/Render 512 MiB instance under realistic web traffic with repeated legitimate logo upload/remove/replacement, prohibited-image rejection and legitimate retry. Measure cgroup peak memory, latency and unchanged 448 MiB protection. The passed Windows 476 MiB private-commit test is not a Linux measurement. The 18-input corpus showed no decision regression; broader real-world screening accuracy remains an acceptance concern.
- Verify final mobile/desktop UI, saved Slogan/category/time zone/service area, immutable published website address, twenty-color controls, autosave and publication. Confirm existing confirmed obligations and financial history remain unchanged.
- Verify ZIP-only grouped discovery with real owner-approved categories and public coverage, including the intended food business/ZIP 77575. Old arbitrary categories appear in Other until explicitly changed by the owner. Do not infer or silently rewrite them.
- Exercise active-delete refusal, terminal archival, block/unblock, quote/job history and protected customer links with authorized synthetic acceptance data. No real customer mutation or live financial transaction is authorized here.
- Perform physical iOS/Android photo-picker cancel/retry, touch, QR scanning and manual screen-reader checks. Viewport automation, QR presentation and simulated iOS are not physical-device acceptance; the previously deferred Android picker investigation is still outstanding.
- Existing provider interoperability, trusted-edge, operational and legal acceptance requirements remain governed by their current runbooks. This UI release neither enables payments nor certifies previously outstanding provider/deployment gates.

Release preparation authorizes the audited source commit and fast-forward push only. It does not declare the application fully production-accepted or perform a deployment.

## Verified findings

### Logo screening

Owner-supplied production diagnostics identify the immediate failure:

```json
{"event":"logo_screening_process_exit","exitCode":null,"signal":"SIGKILL"}
{"event":"logo_screening_failure","reason":"memory_limit","phase":"initialization","elapsedMs":1400,"rssMiB":290,"peakCombinedMiB":461}
```

The existing supervisor intentionally kills OCR when combined web/OCR RSS exceeds 448 MiB, leaving headroom below Render's 512 MiB limit. In this attempt, the application reached screening, but recognition never started. The 503 was therefore a memory-protection rejection, not a contact-information verdict, Turnstile failure, or Cloudinary storage rejection. Storage is attempted only after successful screening. The supplied entries do not establish the deployed commit or the cause of every earlier failed attempt.

The installed English package defaults to its approximately 10.9 MB compressed `4.0.0` model. It also already includes an approximately 3.0 MB compressed integer LSTM model under `4.0.0_best_int`. The implementation uses that bundled model with the existing LSTM-only core, explicitly terminates the worker, bounds the parent image cache/native concurrency, and traces the selected model for deployment. No package or paid service was added. The 448 MiB guard, disposable-process isolation, timeout, concurrency lock, file validation, metadata removal, authorization, and fail-closed result handling remain enabled.

At the initial handoff, the memory improvement was a candidate correction awaiting local verification. The completed local measurements and remaining production acceptance are recorded in the final section below. The original photograph, printed/rotated fixtures, legitimate retries, and repeated 290 MiB-parent/512 MiB aggregate lifecycle benchmark have now run. Windows Job Object results must not be represented as Linux cgroup measurements. The existing resource sequence now uses the observed 290 MiB parent floor.

The sequence also requires a completed contact or clarity rejection for the prohibited photograph. An engine failure or generic 503 cannot satisfy that assertion. A clarity rejection must be reported as clarity, not confident contact detection.

### Existing discovery architecture and the word “food”

The old public `/find` page accepted keyword and ZIP inputs. `directory()` resolves the ZIP with the configured geocoder, rounds the public search point, and uses indexed PostgreSQL discovery in production. File/memory adapters use a bounded-page fallback. The relational directory projection, public-anchor distance ranking, service projection, and criteria-bound cursors are retained.

The keyword predicate is a literal normalized substring match across business name, arbitrary category, service name, and service description. Its few synonym groups cover haircuts, landscaping, cleaning, plumbing, and electrical services. There is no semantic food/category inference: “Bob's Burgers,” a generic “Local services” category, and a “Burger” service do not match “food.” This exclusion is directly established by the code and is represented in the new regression. Exact production values have not been queried, so this is not claimed as the sole proven cause of Bob's Burgers' specific exclusion. Public production reads were unavailable through the web tool.

The new public search requires one ZIP and ignores obsolete keyword/filter parameters. Eligible businesses are grouped by the centralized 21-category taxonomy, with distance ordering within each group, one card per business, no empty categories, and all active offered-service names. Existing pagination remains available. Storefront discovery uses the certified public storefront ZIP; mobile discovery uses certified public coverage and the existing approximate ZIP matching tolerance. Private coordinates are never used for public ranking or exposed by the directory. Full private-address eligibility still runs during quote/booking admission. Directory results explicitly identify their approximate nature.

ZIP directory rendering no longer performs appointment-availability scans. The older internal filtered-discovery contract remains available for existing nonpublic callers and regressions; it is not exposed as the public keyword interface.

### Public area and geocoding

The old review button did not show a busy state and rejected businesses without shared-radius metadata. Its automatic proposal could also fail when the current travel limit could not safely certify the selected public anchor. The replacement Service Area form saves an explicit ZIP/travel-limit confirmation through an owner-scoped, revision-checked transaction. It geocodes the ZIP, conservatively recertifies mobile coverage against the private operating point, updates active mobile limits together, rotates the geographic revision, and appends an audit event. Unsafe or stale proposals fail without changing records. Confirmed appointments and financial facts are not rewritten.

No production network response or log for the owner's Review public area click was supplied. These are verified code-path limitations, not a proven trace of that particular click.

The existing PostgreSQL geography checks are immediate BEFORE-row triggers. The save transaction uses a temporary missing-coverage, fail-closed bridge while updating mobile limits, then writes the complete validated coverage before commit. The bridge is not externally visible or separately committed. This permits both increases and decreases without disabling or deferring the existing triggers. Any failure rolls the transaction back. The resumed native PostgreSQL acceptance cases verified this ordering and rollback behavior.

Storefront businesses must use their declared storefront ZIP for a changed public area. Their operating street address remains private. Historical, independent service limits remain stored until an owner explicitly confirms a replacement shared limit.

The current model uses the business address as the private operating address and the storefront address released after confirmation; there is no separate storefront street-address record. Public discovery uses the separately certified public ZIP/anchor. The implementation preserves that architecture and does not expose the private street address or automatically move the public anchor when private information changes.

The synthetic-geocoding paragraph in Business information was hard-coded presentation, not proof that production used a mock provider. It and the synthetic address placeholder were removed. Existing configuration rejects sandbox mode on public production hosts; production runtime constructs Geocodio, and missing providers fail closed. The supplied production log also reports a verified ZIP-provider result. Complete production provider settings and address-level operation have not been independently inspected.

### Published addresses

Existing server-side enforcement already locks a slug once a published snapshot exists. Unpublishing retains that snapshot and does not unlock the address. This mechanism was preserved rather than replaced. Business information displays the complete address read-only and includes a copy action. New regressions cover the retained lock and independent business-name/timezone editing.

## Implementation scope

- Normal Slogan field; exactly 20 options in each color reel; centralized palettes and foreground/heading contrast selection. Historical records remain readable. Cosmetic index/color compatibility is not required by the owner.
- Required controlled Service type in onboarding, Business information, and the website editor. Identifiers reuse the existing category field; arbitrary new categories and publication without a valid category are rejected. Existing historical categories remain readable and display under Other until explicitly classified; they are not silently rewritten to an inferred category.
- Business information uses human-readable timezone choices with valid IANA values, read-only published address/copy, and persistent Save Changes / Saving... / Saved! states. Inputs are disabled during persistence. Saved! follows successful persistence and resets after another field change.
- Compact segmented job cards, readable dates/phones, contact links, and shared Complete / neutral Delete / red Block icons. Appointment details expansion is removed. Explicit cancellation/refund handling and agreement-backed rescheduling remain accessible.
- Job Delete archives terminal appointments only, using an audited `JOB_ARCHIVE` operation. Active confirmed appointments and pending no-show reviews are rejected server-side. Requests, payments, refunds, allocations, snapshots, original appointment facts, and audit history are retained. Archived jobs remain accessible through Job History's Show archived control; a later active/pending-review state is not hidden by an earlier archive marker.
- Quote cards use the same Complete/Delete/Block component. Block calls existing abuse prevention. Report and Decline remain accessible as text actions without More actions. Reporting history and Business Settings unblock access remain intact. The blocked-request list omits empty request-selection controls when no request is supplied. Blocking does not cancel appointments.
- Generated appointment previews use one row per weekday, compact chips, and explicit Closed/no-eligible-start states. Scheduling calculations and independent daily settings remain unchanged.
- Shared spacing/control/card tokens support the management and customer interfaces while public website colors remain theme-owned.

## Schema, environment, and operational constraints

No Prisma schema or historical migration was changed. Category identifiers reuse existing string/JSON persistence. Archive metadata uses the existing operation architecture with strict application document validation and owner/audit controls. Native PostgreSQL acceptance remains required before claiming schema alignment verified for these changes.

No environment, Auto-Deploy, database limit, production record, account, payment, refund, or release gate was changed. RF and RFL remain untouched. The OCR tracing update is application packaging, not infrastructure. No dependencies were added.

## Initial validation evidence and blockers (before restart)

| Check | Current result |
| --- | --- |
| Theme contrast regression | Passed: all 20-option palettes and derived body, heading, and button foreground combinations meet 4.5:1 in the independent contrast calculation. |
| New focused runtime suite | Aborted with native `Fatal process out of memory: Zone`, exit `-1073740791`; no functional pass/fail conclusion. |
| Lightweight JS/TS syntax inspection | Run separately; this is not semantic TypeScript validation. See ignored `artifacts/premium-dec20/syntax-audit.log`. |
| Full TypeScript, strict ESLint, Prisma, production build | Pending; previous December 19 results do not validate this changed source. |
| Application, PostgreSQL, payment/integrity, HTTP, PWA, browser, and accessibility acceptance | Pending due resource exhaustion; no cases were disabled or treated as passed. |
| Actual photograph and production-equivalent screening benchmark | Pending; no claim that the exact photograph now rejects or that production memory failure is resolved. |

Windows reported roughly 200–260 MiB of available virtual-memory headroom during inspection; an earlier file-search process also hit OS error 1455. The owner instructed continuing inspection and documenting the blocker. No unrelated applications were closed and no Windows settings were changed. The failed test process exited, and inspection found no assignment-owned Node/build/browser process remaining. The pre-existing local port-3000 server was left untouched.

New regression sources cover controlled categories, category updates, ZIP-only mobile/storefront eligibility, service-area financial preservation, address immutability, readable timezone choices, production-geocoder safeguards, and safe archival. The new premium browser harness adds logo replacement/removal, save-state lifetime, copy control, weekday rows, actual blocking, active-delete refusal, rescheduling consent, categorized directory, and responsive/accessibility captures. These new functional tests are not claimed passed.

## Screenshots

Existing synthetic captures from baseline commit `80c7e76...` were retained under `artifacts/premium-dec20/before/`: mobile/desktop dashboard, mobile jobs, and mobile quote management. They contain no owner's data. New after screenshots and additional before captures are pending a successful build/browser run. No images were fabricated or presented as completed acceptance evidence.

## Read-only production search diagnostic

Run only through the established secure PostgreSQL session. This query returns public business metadata and matching booleans/counts, not customer information, private operating coordinates, or connection credentials.

```sql
BEGIN READ ONLY;
SET LOCAL statement_timeout = '10s';
SELECT b.id, b.slug, b.status,
       b.document->>'category' AS category,
       b.document->>'directory' AS directory_enabled,
       b.document #>> '{publicGeography,zip}' AS public_zip,
       b.document #>> '{publicGeography,version}' AS geography_version,
       (d.id IS NOT NULL) AS directory_index_present,
       (SELECT COUNT(*) FROM public."JfOffering" o
        WHERE o."businessId" = b.id AND (o.document->>'active')::boolean
          AND EXISTS (SELECT 1 FROM jsonb_array_elements(o.document->'configurations') c
                      WHERE c->>'mode' = 'SERVICE')) AS active_services,
       (SELECT COUNT(*) FROM public."JfOffering" o
        WHERE o."businessId" = b.id AND (o.document->>'active')::boolean
          AND position('food' IN lower(normalize(concat_ws(' ',
              b.document->>'name', b.document->>'category',
              o.document->>'name', o.document->>'description'), NFKC))) > 0
       ) AS old_food_keyword_matches
FROM public."JfBusiness" b
LEFT JOIN public."JfDirectoryBusiness" d ON d.id = b.id
WHERE b.slug = 'bobsburgers';
ROLLBACK;
```

Review the actual result before assigning Bob's specific failure to keyword matching rather than publication, directory enrollment, geography/index eligibility, or a provider/database failure.

## Remaining production acceptance

After local validation and owner review, manually deploy the reviewed commit without changing release gates. Recheck actual parent/combined RSS and screening outcomes for legitimate and prohibited images, including a legitimate retry after rejection. Confirm real ZIP-provider configuration and Bob's explicitly selected category/public area. Verify ZIP 77575 discovery, immutable address after unpublishing, saved information, blocking/unblocking, archival refusal for active appointments, and unchanged existing bookings. No live payment or refund is authorized by this assignment's automated checks.

## Changed-file inventory

Final static inspection found no environment files, generated test artifacts, image files, private-key blocks, or live credential patterns in the source inventory. This limited pattern scan is not a completed security audit. No schema, historical migration, dependency manifest, payment release gate, RF, or RFL changes are included. Fixture category updates align synthetic profiles with the required taxonomy without changing financial assertions.

The final syntax-only audit passed for 45 TypeScript files. JavaScript syntax and Git whitespace checks passed. Semantic TypeScript, strict ESLint, Prisma, build, PostgreSQL, application, PWA, HTTP, browser, accessibility, and original-photo OCR acceptance remain outstanding. Native runtime validation aborted under insufficient virtual-memory headroom; the owner authorized continued inspection and documentation of this blocker. No assignment-owned orphan test processes were found. Unrelated applications were left running.

After memory is available, run the required suites sequentially, then the isolated premium PostgreSQL and single-browser harnesses and the original-photo resource sequence. Capture and inspect actual mobile and desktop after screenshots. Baseline test results do not validate this draft. The draft is not release-ready. Android photo-picker investigation remains deferred. Changes remain uncommitted, unpushed, and undeployed.

Initial handoff inventory: 68 source and report files. Nothing was staged. Runtime and visual acceptance were pending at that point.

- app/api/core/route.ts
- app/find/loading.tsx
- app/find/page.tsx
- app/globals.css
- components/core/Builder.tsx
- components/core/CustomerSafety.tsx
- components/core/Dashboard.tsx
- components/core/GeneratedSchedule.tsx
- components/core/JobControls.tsx
- components/core/ManagementForms.tsx
- components/core/Onboarding.tsx
- components/core/PublicGeography.tsx
- components/core/QuoteDashboard.tsx
- components/core/ServiceTypeSelect.tsx
- components/core/SiteView.tsx
- components/core/TimeZoneSelect.tsx
- components/core/WorkerJobs.tsx
- components/core/WorkspaceActions.tsx
- components/core/WorkspaceIcon.tsx
- docs/PREMIUM_UI_DEC20.md
- lib/core/business.ts
- lib/core/discovery.ts
- lib/core/discovery-contract.ts
- lib/core/documents.ts
- lib/core/geography-management.ts
- lib/core/logo-screening-engine.cjs
- lib/core/media.ts
- lib/core/onboarding.ts
- lib/core/validation.ts
- lib/core/worker-dashboard.ts
- lib/domain/onboarding.ts
- lib/domain/readable.ts
- lib/domain/service-categories.ts
- lib/domain/website-colors.ts
- lib/domain/website-presentation.ts
- next.config.ts
- scripts/appointments-browser.mjs
- scripts/branding-browser.mjs
- scripts/discovery-browser.mjs
- scripts/eight-corrections-browser.mjs
- scripts/final-refinement-browser.mjs
- scripts/financial-hardening-browser.mjs
- scripts/four-corrections-browser.mjs
- scripts/free-quotes-browser.mjs
- scripts/logo-resource-sequence.ts
- scripts/onboarding-browser.mjs
- scripts/phase3-smoke.mjs
- scripts/phase5-owner-browser.mjs
- scripts/policy-consent-browser.mjs
- scripts/premium-dec20-browser.mjs
- scripts/public-experience-browser.mjs
- scripts/quote-appointment-browser.mjs
- scripts/service-catalog-browser.mjs
- scripts/website-refinement-browser.mjs
- scripts/worker-dashboard-browser.mjs
- scripts/worker-onboarding-postgres.mjs
- scripts/workspace-modernization-browser.mjs
- tests/accessibility.test.ts
- tests/appointment-fixtures.ts
- tests/core.test.ts
- tests/customer-abuse.test.ts
- tests/free-quotes.test.ts
- tests/onboarding.test.ts
- tests/premium-dec20.test.ts
- tests/provider-fixtures.ts
- tests/website-builder.test.ts
- tests/website-refinement.test.ts
- tests/worker-dashboard.test.ts


## December 20 resume verification checkpoint

Validation resumed on the existing `80c7e76bb4e0b92ca35cf8440bc9c049c0db7676` worktree without restarting implementation. This checkpoint is superseded by the final completion subsection when present.

Completed so far:

- Full application suite executed sequentially: 634 cases, initially 631 passed and three failed. The failures were a stale keyword-search assertion, an incorrectly called readiness helper in the new test, and a source assertion tied to a renamed variable. All three files passed on rerun: 35/35. An additional twentieth-palette persistence test passed in both memory and PostgreSQL: 8/8 premium tests. Total distinct covered application cases are now 635; this is not a claim of a single clean 635-case invocation.
- After OCR remediation, all 63 affected core, website, scheduling and logo-lifecycle tests passed.
- Semantic TypeScript and full zero-warning ESLint passed. Two JSX apostrophes were escaped. Both Prisma schemas validated without database access.
- Native PostgreSQL acceptance: premium 8/8, dashboard/archive 15/15, indexed discovery 19/19. All 42 passed on fresh loopback-only, nonce-verified PostgreSQL 17 clusters with restricted application roles. All 15 migrations applied; historical checksum/catalog boundaries, immutable financial facts, rollback probes and schema drift checks passed. All three clusters were stopped and their owned temporary storage removed.
- Production webpack build passed, including semantic checking and 34 static pages. The Slogan textarea then received a stable explicit accessible name after browser discovery of an exact-label failure; affected lint and another complete production build passed.
- Disabled-production HTTP smoke passed. Application HTTP smoke passed after making its synthetic state isolated: registration, verification, login, CSRF refusal, publication, private directory projections, QR, uploads, retired-mode/payment rejection, mock checkout idempotency, protected confirmation and calendar export. No provider or existing database operations were performed.

OCR findings and completed remediation:

The smaller model alone was insufficient. Initial hard-cap attempts failed at 515-524 MiB Windows private commit; the 290 MiB-parent RSS lifecycle also hit the unchanged 448 MiB guard. Failed evidence remains under ignored `artifacts/premium-dec20/ocr-*-initial*` and intermediate logs. The unsuccessful 64 MiB/2 MiB heap experiment and QR-preprocessing experiment were reverted.

The final engine retains the smaller bundled model, emits actual single-channel grayscale PNGs instead of Sharp's default RGB expansion, terminates and recreates its WASM worker between orientations to reclaim recognition high-water allocations, and bounds the isolated process's young generation with `--max-semi-space-size=4`. The old-generation limit remains 96 MiB. Resolution, all four orientations, both transparency backgrounds, confidence rules, contact/QR detection, 25-second timeout, admission lock, 448 MiB aggregate RSS guard, and fail-closed handling remain in place. No infrastructure or environment setting changed.

Final standalone screening: 17/17 fixtures passed, including a transparent legitimate-logo worst case. Direct model comparison: 18 inputs per model, all 18 decisions matched (14 contact rejections, one original-photo clarity rejection, three legitimate allowances). Original-photo clarity rejection is not claimed as confident contact extraction. Peak child RSS was 225 MiB with the original model and 165 MiB with the smaller model, a 26.7% reduction. Mean fixture time was 5,249 ms versus 4,557 ms; maximum smaller-model time was 11,740 ms. The comparison holds the final preprocessing and worker lifecycle constant; it is not a production throughput or SLA benchmark.

Both three-round real upload/remove/reject/retry lifecycles passed at an initial 290 MiB parent floor. Ordinary peak combined RSS was 435 MiB; the hard 512 MiB Windows Job Object run peaked at 476 MiB aggregate private commit and 434 MiB combined RSS. This leaves 36 MiB below the hard Windows cap and 77 MiB between the ordinary RSS peak and the owner-reported 512 MiB Render limit. Windows private commit, summed RSS and Linux cgroup accounting differ: actual Linux/Render verification remains required. The direct-engine model comparison uses raw fixture inputs; the upload lifecycle separately exercises real 1920px normalization. Its projected 290 MiB sums are not container measurements.

Conditions: Windows 11 build 22631, Node 22.20.0, AMD Ryzen 3 3250U, four logical CPUs, 3,500 MiB reported RAM. Resource-intensive suites ran sequentially. OCR workers closed between cases. No recognized text or copy of the original photograph was retained in generated artifacts.

Browser verification remains in progress at this checkpoint. The initial premium browser run passed its preceding checks with no recorded page errors, then exposed the Slogan exact-label issue; its browser and server shutdown are confirmed. Failed evidence is preserved in `artifacts/premium-dec20/browser-attempt-1/`. The revised premium, directory, onboarding and PWA workflows, final screenshots and final source/bundle audit are pending completion. No unexecuted check is recorded as passed.


Checkpoint update: the Slogan-label browser correction passed on rerun. That run then exposed stale hidden blocked-customer data after blocking from a job card. Dashboard now mounts the safety controls only while Business Settings is visible and the blocked-customer panel is expanded, refreshing the list when it is reopened or revisited. Affected lint passed; the rebuilt application and complete browser rerun are pending at this checkpoint. Both failed browser runs closed their owned browsers and servers; the second is preserved under `artifacts/premium-dec20/browser-attempt-2/`.

## Final validation completion after restart (before release approval)

The existing implementation was preserved and completed in the isolated `feat/jobfray-rebuild` worktree. HEAD remains `80c7e76bb4e0b92ca35cf8440bc9c049c0db7676`. Nothing was staged, committed, pushed, deployed, or changed in the original checkout, RF, or RFL. No production records, release/payment gates, environment files, or provider settings were modified.

### Defects corrected during validation

- Corrected three stale or incorrectly invoked test assertions rather than restoring obsolete keyword search or prior UI behavior. Browser fixtures now use isolated synthetic state and the current category, pricing, universal-hours, per-service calendar, and booking-summary controls.
- Escaped JSX apostrophes caught by strict lint.
- Added stable Slogan accessible names in onboarding, builder, and content settings.
- Fixed stale blocked-customer controls: load them only when the settings panel is visible and expanded, and refresh on reopening. Blocking and unblocking now work immediately without changing existing appointments.
- The smaller OCR model alone failed the memory acceptance tests. Fixed RGB expansion after grayscale conversion, reclaimed WASM allocations between orientations, and bounded the isolated worker's young generation. No screening confidence, resolution, orientation, timeout, contact-detection, authorization, or fail-closed safeguard was relaxed.
- Reused the installed browser for PWA testing instead of requiring an unavailable Chrome path. No browser or package download was needed.

### Executed validation

| Check | Actual result |
| --- | --- |
| Full sequential application regression | 634 executed; initially 631 passed and three failed. All three affected files then passed, 35/35. One additional palette case brings distinct application coverage to 635. This was not a single clean 635-case invocation. |
| Added premium coverage | 8/8 passed in memory and 8/8 on native PostgreSQL, including twentieth-color persistence and publication. |
| OCR-affected application regression | 63/63 passed after final engine changes. |
| Semantic TypeScript | Passed `tsc --noEmit`; production build also performed semantic checks. |
| Strict ESLint | Passed full `eslint . --max-warnings=0`. |
| Prisma validation | Both active and proposal schemas passed, using synthetic loopback configuration without a database connection. |
| Native PostgreSQL 17 | Premium 8/8, dashboard/archive 15/15, indexed discovery 19/19: 42/42 passed. All 15 migrations applied; historical preservation, restricted roles, financial invariants, rollback and drift probes passed. |
| Production build | Webpack production build passed; 34 static pages, route generation and output tracing completed. |
| HTTP suites | Disabled-production smoke and isolated synthetic application smoke passed. Covered auth/CSRF, publication/privacy, uploads, legacy-mode refusal, idempotent mock checkout, protected confirmation and calendar export. |
| Premium browser | Passed; 24 axe scans, zero violations and page errors. |
| Directory browser | Passed; 30 axe scans, zero violations and page errors. |
| Onboarding browser | Passed; 42 axe scans, zero violations and page errors. All six steps exercised for mobile, storefront and both; legacy drafts/publication preserved. |
| PWA browser | Eight check groups passed: manifest/installability, responsive dialog, keyboard dismissal/focus, browser fallbacks, offline privacy and simulated iOS/standalone behavior. No physical installation or push delivery claimed. |
| Browser total | 96 automated axe scans, zero violations. Automated checks do not replace manual screen-reader or real-device acceptance. |

Browser coverage includes 320, 390 and 430 px mobile widths and desktop. Onboarding/directory additionally checked 768 px. Keyboard and Escape focus restoration, autosave/reload, selected-date transfer with no hold created by navigation, public/private projections, service-area saves, twenty distinct colors per reel, photo replacement/removal, active-delete refusal, archive preservation, block/unblock, job/quote histories, reschedule consent, and mock quote conversion were exercised. Financial operations were synthetic mocks only. QR presentation was exercised; this run does not claim independent QR decoding or real-device scanning.

### OCR memory and screening conclusion

The final offline corpus comparison used the same preprocessing and worker lifecycle for both models. All 18 decisions matched: 14 contact rejections, one clarity rejection of the original photograph, and three legitimate allowances. The original photo was not confidently identified as contact text by either model; both rejected it for clarity. The standalone screening suite passed 17/17 fixtures, including the transparent legitimate-logo case. No recognized text or copy of the original photograph was retained.

| Measurement | Original model | Smaller model |
| --- | --- | --- |
| Peak child RSS, raw-engine corpus | 225 MiB | 165 MiB |
| Mean child RSS | 168.7 MiB | 117.8 MiB |
| Mean per-fixture time | 5,249 ms | 4,557 ms |
| Maximum per-fixture time | 12,737 ms | 11,740 ms |

Peak child RSS decreased 26.7%, with no decision regression on this corpus. This is fixture evidence, not a statistical guarantee of unchanged OCR recall or a production throughput benchmark.

Three real upload/remove/reject/retry rounds passed with a 290 MiB initial parent floor. Ordinary combined RSS peaked at 435 MiB, below the unchanged 448 MiB guard. A separate Windows Job Object run enforcing a 512 MiB aggregate private-commit cap passed all three rounds, peaking at 476 MiB private commit and 434 MiB combined RSS. The observed margins are 36 MiB below the Windows cap and 77 MiB between ordinary peak RSS and the owner-reported 512 MiB Render limit. The smaller model plus lifecycle fixes resolve the reproduced local failure; the model swap alone did not.

Windows private commit, summed process RSS, and Linux cgroup memory are different measurements. The 512 MiB Render comparison is against the owner's recorded instance limit, not a live provider inspection. Realistic Linux/Render load and concurrent web traffic remain required acceptance. Hardware: Windows 11 build 22631, Node 22.20.0, Ryzen 3 3250U, four logical CPUs, 3,500 MiB RAM. Intensive operations ran sequentially, not in parallel.

### Final scope, security and visual review

Owner-scope checks, strict request validation, revision checks, parameterized directory SQL, approximate public-anchor ranking, private-address admission, protected customer capabilities, and immutable financial records remain intact. Job deletion is an audited terminal-record archive, not physical deletion or cancellation. Service-area changes are atomic and preserve historical obligations. ZIP-only directory requests skip unnecessary availability scans while retaining bounded pagination and private-location protections.

Static final-build inspection scanned 66 browser JavaScript chunks: no checked private-configuration/credential patterns or private provider endpoint were found. Output traces include the smaller model, screening child/engine and WASM runtime, with model files present. Changed-file credential-pattern scanning found no hits. These checks are bounded static checks, not a penetration-test certification or exhaustive proof of secret absence.

No schema, migration, dependency manifest, environment, deployment configuration, runtime gate, or payment implementation changes are part of this diff. Historical migrations were preserved. The changed-file audit records 75 files (68 from the handoff plus seven additional validation/remediation paths); the index remains empty.

Final premium captures are under `artifacts/premium-dec20/after/` (26 PNGs). Representative final mobile dashboard and desktop directory images were visually inspected; earlier inspections also covered 390 px dashboard/job controls and 430 px directory. No horizontal overflow, clipping or inaccessible labels were detected in the exercised layouts. Synthetic sandbox notices in screenshots are intentional. Original before-captures and failed-run evidence remain preserved separately.

Evidence:

- `artifacts/premium-dec20/regression.log`, `affected-regression.log`, `premium-final-unit.log`, `ocr-affected-tests.log`.
- `typecheck-final.log`, `lint-final.log`, `prisma.log`, `prisma-proposal.log`, `build-final.log`, `http-smoke-final.log`, `application-smoke-final.log` under the same directory.
- `postgres.log`, `postgres-dashboard.log`, `postgres-discovery.log`; native result JSONs under `artifacts/premium-dec20-pg/`, `artifacts/dashboard-12/`, and `artifacts/discovery-11/`.
- `ocr-summary.json`, `ocr-model-comparison.json`, `ocr-rss-lifecycle.log`, `ocr-constrained.log`; initial unsuccessful attempts remain retained and are not counted as passes.
- `final-browser-summary.json`, `after/results.json`, `directory-browser/results.json`, `pwa-browser/browser.json`; onboarding evidence at `artifacts/visual-builder/browser/results.json`.
- `scope-security-audit.json`, `bundle-security-audit.json`, `final-git-audit.json`, `final-check-exit-codes.json`, and `final-browser-exit-codes.json`. Generated artifacts are ignored local evidence, not committed assets.

Owned browser/server processes are closed by each harness. Final process inspection found no remaining matching local verification server, browser harness, OCR child, or JobFray disposable PostgreSQL process. Native test clusters were stopped and their nonce-verified temporary directories removed. OCR workers terminated between cases. No unrelated processes were intentionally stopped.

Final `git diff --check` passed; HEAD/branch and the empty index were reconfirmed. All 15 saved historical migration checksums match byte-for-byte. Six migration files have existing Windows CRLF checkouts against LF Git blobs; their saved byte checksums still match and no migration was rewritten.

### Remaining production acceptance

1. Review the uncommitted implementation and final mobile/desktop captures.
2. Verify repeated legitimate/rejected/retry uploads on the actual Linux/Render 512 MiB instance under realistic web load; observe cgroup peak memory, guard behavior and latency. No production performance or deployed fix is claimed here.
3. Confirm actual published-owner category, ZIP/service-area and directory behavior, including the owner's intended food business. No production records were inspected or modified to manufacture that result.
4. Perform physical iOS/Android, native photo-picker/cancel/retry, QR scanning, touch, and manual screen-reader acceptance. Browser viewport and simulated iOS checks are not those tests. The prior Android picker investigation remains deferred.
5. Obtain separate authorization for deployment and any live provider interoperability/production checks. Existing provider and release gates remain unchanged.

Application changes are ready for owner review on the strength of local regression, native persistence and browser evidence. Production readiness remains conditional on the acceptance above. No production deployment, live payment, provider operation, or environment change occurred.

### Final changed-file inventory

- `app/api/core/route.ts`
- `app/find/loading.tsx`
- `app/find/page.tsx`
- `app/globals.css`
- `components/core/Builder.tsx`
- `components/core/CustomerSafety.tsx`
- `components/core/Dashboard.tsx`
- `components/core/GeneratedSchedule.tsx`
- `components/core/JobControls.tsx`
- `components/core/ManagementForms.tsx`
- `components/core/Onboarding.tsx`
- `components/core/PublicGeography.tsx`
- `components/core/QuoteDashboard.tsx`
- `components/core/ServiceTypeSelect.tsx`
- `components/core/SiteView.tsx`
- `components/core/TimeZoneSelect.tsx`
- `components/core/WorkerJobs.tsx`
- `components/core/WorkspaceActions.tsx`
- `components/core/WorkspaceIcon.tsx`
- `docs/PREMIUM_UI_DEC20.md`
- `lib/core/business.ts`
- `lib/core/discovery-contract.ts`
- `lib/core/discovery.ts`
- `lib/core/documents.ts`
- `lib/core/geography-management.ts`
- `lib/core/logo-screening-engine.cjs`
- `lib/core/logo-screening.ts`
- `lib/core/media.ts`
- `lib/core/onboarding.ts`
- `lib/core/validation.ts`
- `lib/core/worker-dashboard.ts`
- `lib/domain/onboarding.ts`
- `lib/domain/readable.ts`
- `lib/domain/service-categories.ts`
- `lib/domain/website-colors.ts`
- `lib/domain/website-presentation.ts`
- `next.config.ts`
- `scripts/appointments-browser.mjs`
- `scripts/branding-browser.mjs`
- `scripts/discovery-browser.mjs`
- `scripts/eight-corrections-browser.mjs`
- `scripts/final-refinement-browser.mjs`
- `scripts/financial-hardening-browser.mjs`
- `scripts/four-corrections-browser.mjs`
- `scripts/free-quotes-browser.mjs`
- `scripts/http-smoke.mjs`
- `scripts/logo-model-comparison.mjs`
- `scripts/logo-resource-sequence.ts`
- `scripts/logo-screening-benchmark.ts`
- `scripts/onboarding-browser.mjs`
- `scripts/phase3-smoke.mjs`
- `scripts/phase5-owner-browser.mjs`
- `scripts/policy-consent-browser.mjs`
- `scripts/premium-dec20-browser.mjs`
- `scripts/public-experience-browser.mjs`
- `scripts/pwa-browser.mjs`
- `scripts/quote-appointment-browser.mjs`
- `scripts/service-catalog-browser.mjs`
- `scripts/website-refinement-browser.mjs`
- `scripts/worker-dashboard-browser.mjs`
- `scripts/worker-onboarding-postgres.mjs`
- `scripts/workspace-modernization-browser.mjs`
- `tests/accessibility.test.ts`
- `tests/appointment-fixtures.ts`
- `tests/branding.test.ts`
- `tests/core.test.ts`
- `tests/customer-abuse.test.ts`
- `tests/free-quotes.test.ts`
- `tests/onboarding.test.ts`
- `tests/premium-dec20.test.ts`
- `tests/provider-fixtures.ts`
- `tests/public-experience.test.ts`
- `tests/website-builder.test.ts`
- `tests/website-refinement.test.ts`
- `tests/worker-dashboard.test.ts`
