# December 20 final production refinements

Baseline: `6a83b29031a1706076be343ff8b5ee84ba6865f1`, isolated `feat/jobfray-rebuild` worktree.

Status: all nine corrections implemented and local verification completed, with the initial full-regression failures and affected reruns explicitly recorded below. The owner subsequently approved release preparation, a local commit and a push to production main. Manual Render deployment remains owner-operated; no deployment, production-record operation, live payment, gate/environment change, Auto-Deploy setting change, RF/RFL change or original-checkout modification was performed during this assignment.

## Findings and corrections

1. **Missing Upcoming Jobs actions.** The indexed PostgreSQL feed returned `appointment: null` when a confirmed service request had no subsequent `APPOINTMENT` operation. Memory fixtures synthesized that initial appointment, and the UI hid all controls for null. Both paths now share the initial-appointment projection, without an extra database query per card. The existing green Complete, neutral Delete and red Block icon treatment is preserved. Completion remains subject to its existing end-time rule and updates operational history. Active deletion is refused; terminal deletion is an audited archive. Blocking changes future admission, not existing bookings or financial facts.
2. **Service Area reset.** The form had no durable success state and was keyed by the business revision, so a successful refresh remounted it and reset the acknowledgement. The form now keeps its identity across revisions and uses the shared persisted-baseline save state. Values remain after errors; successful saves display green Saved! until the next edit. Reverting to saved values disables saving. New service-area configuration can be explicitly certified without an artificial ZIP/radius edit; configured unchanged forms remain disabled. The checkbox is now "I confirm my service area." Server-side revision checks, geocoding, conservative coverage, atomic offering updates and rollback remain enforced. Native synthetic persistence succeeds; no production request receipt, provider response, or database access was available to establish a distinct live geocoding/write failure.
3. **Numerical logo false positives.** The domestic telephone pattern lacked a leading token boundary and could match a phone-shaped substring inside `user44172017835`. It now rejects standalone numbers and contact details while permitting alphanumeric identifiers and legitimate short logo numbers. Screening remains enabled. Smaller integer OCR model, grayscale processing, per-orientation worker teardown, 96 MiB old generation, bounded young generation, 448 MiB aggregate RSS guard, timeout, QR detection and fail-closed behavior remain unchanged. The actual TikTok screenshot was not attached; the supplied username and synthetic image fixtures are testable, but the exact OCR text/rule from that upload is not claimed as observed production evidence.
4. **Oversized weekdays.** Native checkbox containers are replaced by reusable Mon-Sun buttons with `aria-pressed`, 44px targets, solid selected brand color, neutral unselected color and no visible checkbox square. Existing weekly and generated scheduling mutations remain intact.
5. **Save consistency.** `SaveForm` and `SaveButton` compare current form data plus structured configuration against the last acknowledged server-persisted baseline. They implement disabled unchanged, enabled Save Changes, disabled Saving..., green checkmark Saved!, failed-value preservation, validity checks and a synchronous duplicate-submission lock. Scoped CSS specificity was corrected so workspace button rules cannot override gray unchanged or green Saved! states, and Delete Account remains red. Applied to profile, declarations, service area, service catalog, legacy/generated availability and notifications. Website autosave uses the same visual state button and existing serialized revision-aware saver. New service saves retain the returned identity so a later edit updates the service instead of creating another listing. Onboarding cannot continue while required step information is invalid.
6. **Duration prefix corruption.** The former minute control was bounded at 59 and only forwarded valid keystrokes. Typing 60 forwarded 6 and suppressed 60; 75 forwarded 7 and suppressed 75, leaving display and canonical state inconsistent. Duration inputs now retain local editing parts and commit whole integer total minutes on focus exit/Enter. Excess minutes normalize into hours, invalid values remain visible with an error, and service durations retain their minimum. Other minute-valued controls already use canonical total minutes. No silent truncation or clamping is added.
7. **Publication.** Removed the separate readiness button and business-facing Unpublish control. Publishing invokes the existing server readiness transaction. A focused panel shows Publish Website, Publishing..., Published! with View Website, or Publish Changes from persisted publication state. Current published content cannot be republished through an enabled button. Processing stays locked through authoritative refresh; errors show required corrections. Slug assignment remains immutable.
8. **Account deletion.** Inspected the existing database-backed sessions, tokens, business uniqueness, operation history and financial preservation model. Closure requires an authenticated owner, current password, literal DELETE acknowledgement and rate limits. Under tenant/account locks it refuses unresolved appointments, no-show claims, checkouts, uncertain expired payments and unresolved refunds. It then suspends the site, removes directory eligibility, disables push, marks the retained account deleted, replaces its credential with an unusable sentinel, revokes all sessions/tokens/devices and appends an audit event. The business row remains to reserve its unique subdomain forever. No request, financial snapshot, payment event, refund or audit history is physically deleted.
9. **Six versus eight starts.** The configuration preview independently filtered starts and captured service durations only when its form mounted. After a service-duration edit, the manager could still preview an old three-hour service: 9 AM-5 PM with hourly starts then correctly filters to six starts through 2 PM, while the current one-hour service can offer eight. Service facts are now refreshed from authoritative offering props without resetting unsaved hours. Preview and customer availability use the same eligibility engine. Tests cover the exact eight starts 9 AM through 4 PM, three-hour/shortened-hours six-start boundaries, count limits, blocked dates, final-slot capacity and stale-duration refresh. Legitimate notice, business hours, buffers, blocked time and shared capacity are not bypassed. No specific live stored configuration was inspected, so the production screenshot's exact cause remains conditional on its recorded values. Weekday headings are above wrapping chips; narrow layouts use three columns across the available width.

## Schema, migration, environment and retention

No SQL schema, Prisma schema, historical migration, provider configuration, dependency or environment change is required. `Account.deletedAt` is an optional field in the existing validated account JSON document; the business uses the existing SUSPENDED state and existing unique slug. Native PostgreSQL acceptance uses the existing 15 migrations and restricted application role. No production migration or connection was performed.

Account closure is not immediate erasure of every personal record. Financial, audit and confirmation history, the retired slug, and identifiers needed for reconciliation remain retained under the established retention process. Public website/media access and future admission stop; protected historical customer confirmations remain governed by their existing capability controls. A production retention/privacy review must set legal retention and eventual minimization requirements; no invented legal duration or provider deletion guarantee is introduced. The retained account keeps its email uniqueness; same-email self-service re-registration is not currently supported and should be included in owner retention/lifecycle review. Old application code is not deletion-aware: do not blindly roll back after closures. A compatible forward repair is preferred, and any rollback must preserve the deletion marker/authentication guard as well as expanded theme compatibility.

## Validation evidence

Executed results:

- Full unit/integration invocation: **649 tests; 646 passed, 3 failed**, no skipped or cancelled cases. One new test called a nonexistent fixture method; corrected to exercise the actual checkout admission boundary. Two existing real OCR lifecycle tests hit the unchanged 25-second startup deadline. The affected three files were then rerun: **33/33 passed**, without raising timeouts or memory limits. All 649 distinct cases passed across the initial invocation and affected rerun; this is not a claim that the initial full invocation was clean. Logs: `artifacts/final-production-dec20/regression.log` and `affected-regression.log`.
- Native PostgreSQL final acceptance: **14/14 passed** against PostgreSQL 17; 15 migrations applied, restricted role, loopback/nonce/system identity verified, financial/catalog/history constraints and schema drift probes passed. Disposable cluster stopped and owned temporary storage removed. Evidence: `artifacts/final-production-dec20-pg/postgres-results.json`, `artifacts/final-production-dec20/postgres-final.log`.
- Strict semantic TypeScript, whole-repository ESLint with zero warnings, both Prisma schema validations, Prisma Client generation and final production webpack build passed. Build generated 34 static pages and runtime traces. Logs: `typecheck-final.log`, `lint-final.log`, `prisma.log`, `prisma-proposal.log`, `prisma-generate.log`, `build-final.log` under the same evidence directory.
- Final refinements browser suite passed: **20 automated WCAG A/AA scans**, zero violations/page errors/overflow at 320, 390, 430 and 1280px. Verified actual mock-paid confirmed cards, block without cancellation, active-delete refusal, completion into history, failed-save preservation, persistence after refresh, unchanged/reverted/saved colors, duration normalization, selected-service preview/customer agreement, eight 9 AM-4 PM starts, 44px weekday targets, chip fit, publication, account deletion blockers, focus restoration, and revocation. Browser/server cleanup confirmed in `browser/results.json`. Test fixtures were corrected to satisfy existing business-hours/consent requirements and select the service under test explicitly; application guards were not weakened.
- Both public HTTP and application HTTP suites passed, including CSRF/authentication, privacy, idempotent mock payment/confirmation/calendar, secure uploads, fail-closed legacy routes and current free-quote behavior.
- Directory browser suite passed **30 accessibility scans**, zero violations/page errors, including ZIP discovery, service visibility, private-location protections, keyboard order and removed-filter compatibility.
- Scope/security inspection: **34 intended files**, no staged changes, all **15 historical migration hashes unchanged**, `git diff --check` passed, no payment-gate/environment/provider/dependency/schema changes. Checked credential patterns found no matches; 66 client JavaScript chunks contained none of the private configuration names scanned. OCR child/engine and smaller integer model are present in production tracing. This is bounded static inspection, not a guarantee against every vulnerability.

- Onboarding browser: combined, mobile-only and storefront-only owner flows passed with 35 zero-violation accessibility scans. The legacy portion initially stopped because an old test attempted to click Continue with an invalid saved phone. Updated the test to assert disabled and use Back to correct the phone. The affected legacy-only rerun passed saved-draft recovery, explicit schedule adoption/cancel, legacy-history preservation, notice synchronization, plus 5 zero-violation acquisition-page scans. The original nonzero invocation remains recorded; no claim of an uninterrupted clean onboarding invocation. Logs: `onboarding-browser.log`, `onboarding-legacy-final.log`.
- PWA suite passed: real Chromium eligibility/manifest/worker headers, narrow-layout dialog and keyboard focus, offline privacy, simulated native/iOS/standalone states; no manifest, installability, console or responsive issues. Physical installation is unverified. Evidence: `pwa-browser.log`, `pwa-browser/browser.json`.
- OCR accuracy/performance: **20/20 synthetic fixtures correct** (6 legitimate, 14 prohibited), zero operational failures. Includes `user44172017835`, numbered studio/reference logos and actual telephone/email/URL/QR/contact fixtures. Median **1,732 ms**, maximum **5,706 ms**, maximum measured combined RSS **222 MiB**. Benchmark now fails on operational errors rather than misclassifying them as legitimate acceptance. Evidence: `screening/results.json`, `ocr-screening.log`.
- Loaded OCR lifecycle under an actual Windows Job Object **512 MiB aggregate private-commit cap**: **3/3 rounds passed**, starting with a 290 MiB parent floor. Upload, remove, reject the previously authorized local handwriting photo, and legitimate retry all succeeded without retaining/copying the source photo. The photograph was rejected for clarity, not a generic operational failure. Peak private commit **482 MiB** (30 MiB below cap); peak combined RSS **436 MiB** (12 MiB below unchanged 448 MiB guard and 76 MiB below the owner's recorded Render limit). This is Windows evidence, not Linux cgroup proof. The supplied handwriting photo is not the unavailable TikTok screenshot. Evidence: `ocr-hard-limit.log`.
- Final screenshot review inspected mobile job controls, 320px schedule and 390px deletion dialog, plus desktop job controls. All final refinements captures and accessibility records are under `artifacts/final-production-dec20/browser/`. Useful captures: `upcoming-controls-390.png`, `settings-schedule-320.png`, `account-deletion-dialog-390.png`, `upcoming-controls-1280.png`. Old failure captures are diagnostic evidence and are not final acceptance captures.
- Owned-process inspection after browser/OCR/database completion found no matching test server, Playwright browser, OCR child or disposable PostgreSQL process. Unrelated user applications were not stopped.

All resource-intensive checks run sequentially. Generated logs, screenshots and disposable fixtures stay under ignored `artifacts/final-production-dec20/` and `artifacts/final-production-dec20-pg/`.

## Remaining production-only acceptance

- Inspect the actual failing Service Area request/response and persisted values if failures persist; no production record or provider setting was inspected or changed here.
- Re-test the actual TikTok screenshot and representative owner logos. No exact screenshot or its OCR trace was provided. Never log recognized text or copy private source images into Git.
- Verify Linux/Render 512 MiB cgroup memory and latency under realistic concurrent web traffic. Windows memory acceptance is not a Linux measurement. The two initial full-suite OCR startup timeouts must remain part of cold-start/load acceptance; do not relax fail-closed guards as a workaround.
- Verify account closure and retention with separately authorized synthetic production acceptance data, including site/media invisibility, slug retirement, session revocation, and late-payment administrative recovery. Do not delete real accounts or transact as an automated acceptance shortcut.
- Verify physical Android/iOS picker behavior, touch, QR scanning and manual screen-reader usability; browser viewport/PWA simulation is not physical-device certification.
- Confirm actual production migration ledger compatibility through the separately supplied read-only procedure before any later deployment. No new migration is introduced, but the live ledger remains unverified in this session.

## Release preparation after Windows restart

The isolated `feat/jobfray-rebuild` worktree was recovered at baseline `6a83b29031a1706076be343ff8b5ee84ba6865f1`. All 34 intended changed files remain present. Every saved application-source SHA-256 matches the completed validation evidence. All source/test scripts predate the final zero-warning ESLint run; subsequent release-preparation edits affect only this report. Completed validation is reused, without rerunning successful suites or erasing the original failures and affected reruns.

A fresh fetch found `origin/main` at the same baseline: no intervening production-main commits require reconciliation. Release uses a normal fast-forward push from the isolated worktree; no force push, destructive Git operation or change to the original checkout's local main branch is required. Requested commit subject: `Resolve production scheduling, management controls, and save-state defects`. The final commit SHA is provided in the completion response and Git history, avoiding a self-referential hash in its own contents.

Final scope/security review covers the owner/CSRF-protected account-closure boundary, password reauthorization, session/token revocation, unresolved-obligation blockers, tenant filtering, immutable financial preservation, shared allocation invariants and fail-closed OCR controls. Only the explicit 34-file source/test/documentation allowlist is staged. No generated images, screenshots, test stores, build output, local environment files, credentials or private customer records are included. Test contact details and request fixtures are synthetic. All 15 historical migration files retain their baseline SHA-256 checksums. Credential-pattern scanning and static review found no new credential or private-record exposure; these checks are bounded, not a universal security guarantee. Local audit evidence remains ignored at `artifacts/final-production-dec20/release-preparation-audit.json`.

### Manual deployment instructions

1. Before manual deployment, confirm the production migration ledger using the previously supplied read-only verification procedure. No production database was accessed here; live pending/failed/divergent migration status is not certified by local checksum verification.
2. This release adds **no migration**, Prisma schema change, dependency or environment requirement. Keep existing production build/start/migration configuration, payment gates and Auto-Deploy settings unchanged. Do not reset, seed or manually alter production records.
3. In Render, manually select the exact production-main commit SHA from the completion response. This assignment pushes source only and does not trigger a manual deployment or call Render APIs.
4. After deployment, complete the production-only acceptance checklist below: real saved Service Area/refresh and eligibility, eight-start calendar agreement, management controls on legitimate confirmed appointments, persistent save states, publication, actual owner logo and Render/Linux OCR load, and account-closure/retention checks using separately authorized synthetic data. Do not perform live payments or delete real customer/business records as an acceptance shortcut.
5. Monitor sanitized application/health/OCR failures. Keep the 25-second OCR deadline and 448 MiB guard intact. Prefer forward repair; any rollback after account closures must preserve deletion-aware authentication, retired subdomains and expanded-theme compatibility. Do not blindly deploy the older baseline after closures.

## Final modified-file inventory

- `app/api/core/route.ts`
- `app/globals.css`
- `components/core/AccountDeletion.tsx`
- `components/core/Builder.tsx`
- `components/core/Dashboard.tsx`
- `components/core/GeneratedSchedule.tsx`
- `components/core/ManagementForms.tsx`
- `components/core/NotificationSettings.tsx`
- `components/core/Onboarding.tsx`
- `components/core/PublicGeography.tsx`
- `components/core/PublicationPanel.tsx`
- `components/core/SaveState.tsx`
- `components/core/ScheduleInputs.tsx`
- `components/core/SetupFields.tsx`
- `components/core/WeekdayButtons.tsx`
- `components/core/WorkerDetails.tsx`
- `docs/FINAL_PRODUCTION_REFINEMENTS_DEC20.md`
- `lib/core/account-deletion.ts`
- `lib/core/allocation-capacity.ts`
- `lib/core/appointments.ts`
- `lib/core/availability.ts`
- `lib/core/booking.ts`
- `lib/core/documents.ts`
- `lib/core/logo-screening-engine.cjs`
- `lib/core/model.ts`
- `lib/core/security.ts`
- `lib/core/worker-dashboard.ts`
- `lib/domain/duration.ts`
- `lib/domain/schedule-preview.ts`
- `scripts/final-production-dec20-browser.mjs`
- `scripts/logo-screening-benchmark.ts`
- `scripts/onboarding-browser.mjs`
- `scripts/worker-onboarding-postgres.mjs`
- `tests/final-production-dec20.test.ts`
