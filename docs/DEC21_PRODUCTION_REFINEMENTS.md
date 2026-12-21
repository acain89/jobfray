# December 21 production refinements

Baseline: `f025793035b5fe11a5531c5ba78363e3acc8c7ad`, isolated `feat/jobfray-rebuild` worktree. All six items and the subsequently approved shared scheduling revision are implemented. The owner-run production read-only inspection established item 5: Fries is saved as a three-hour service, so seven hourly starts are correct. Local verification is complete; original failures and successful reruns are distinguished below. The owner subsequently approved release preparation, a local commit and a fast-forward push to production main. Deployment remains manual and is not performed by this assignment.

## Findings and implementation

1. Action dialogs embedded operational/financial explanations and long labels in routine worker interactions. Appointment and quote confirmations now use Back plus Complete/Delete/Confirm/Block/Report, paired horizontally within the existing dialog styling. Routine blocking sends the existing OTHER audit category without requiring a reason selection. Report-specific reason selection remains. Authorization, version checks, existing cancellation/refund rules and historical records remain server enforced.
2. Rescheduling remained active both in worker UI and the appointment service. Worker controls/forms are removed. The HTTP operation and service boundary return 410 for obsolete rescheduling. Historical RESCHEDULED events, original times, replacement allocations and agreement evidence remain valid/readable. Direct date/time arrangements remain between the parties, without another JobFray fee. Historical booking facts are not rewritten to track private arrangements.
3. Account closure previously refused pending/confirmed work or refunds. It now cancels outstanding service appointments, releases capacity, closes submitted/responded quotes, expires pending requests, preserves financial/provider jobs, retires the slug, removes public eligibility and revokes access in the tenant/account transaction. Customer cancellation email is durably queued where a recorded email exists; protected confirmations show the cancelled state. No external delivery occurs inside the transaction. Verified payment evidence produces the existing owner-authorized WORKER_CANCELLED refund. Missing/ambiguous evidence produces a stable ACCOUNT_CLOSURE_REFUND operation, retried independently of owner sessions by existing reconciliation. Existing pending/failed financial operations are retained. Refund processing continues through the existing provider worker, existing gates and provider idempotency/confirmation protections; closure does not mark a provider refund complete. Historical phone-only customers cannot be reached by email: a scoped audit and durable CLOSURE_CONTACT_REVIEW operation visible to existing failed-operation alerts flag missing email, and administrative/manual follow-up remains necessary; SMS is not reintroduced.
4. Weekday appearance was vulnerable to more-specific workspace hover/focus/active styles. Browser verification reproduced a background-transition intermediate color (rgb(60,83,115) instead of the unselected neutral), so weekday transitions are disabled rather than hiding the defect with a wait. Explicit selected/unselected rules cover hover/focus/active states, centered flex labels, immediate blue/white state, neutral unselected state and keyboard-visible outlines. Seven 44px targets fit in one row when container width permits; narrower containers wrap instead of shrinking targets or overflowing.
5. **Production diagnosis confirmed by the owner's read-only inspection.** Fries is persisted at 180 minutes; Flipping and Frying are 60 minutes; all current service buffers are zero. With business hours 9 AM-6 PM, nine requested starts and 60-minute spacing, Fries correctly has seven starts (9 AM-3 PM). A three-hour service also explains the eight starts through 2:50 PM with 50-minute spacing. The scheduling calculation was not changed to conceal the configuration. The service editor displays the saved three hours; synthetic acceptance changes Fries to one hour, verifies server persistence and reload, and compares manager preview with customer availability (nine hourly starts through 5 PM). The selected service duration is displayed beside the preview selector, and reduced previews explain that the entire appointment must fit within business hours. No production duration or other production record was changed. A separately reproduced legacy preview defect dropped actual configured buffers while customer eligibility retained them. Manager previews now accept the authoritative service configuration, preserving those buffers; the final revision preserves individual durations and legitimate buffers during adoption. The shared eligibility engine remains authoritative.
6. Public offerings/prices, business hours, shared availability, category and service area already use live tenant records. Website content/theme/logo used a separate published copy, requiring republishing. Successful validated saves now update draft and published content atomically after initial publication; profile and website slogans stay synchronized. The profile validator/control now accepts the editor's existing 3,000-character limit, preventing valid long wording from failing during synchronization; no content is truncated. Draft sites still require explicit first publication and readiness validation. Suspended sites are not republished. The public site is force-dynamic and APIs read current records; no persistent public-page cache requires invalidation. An already-open customer page must be refreshed to fetch changes; no realtime push system is introduced. Published owners see status/View Website, without Publish Changes.

## Superseding shared scheduling revision

The owner's final December 21 instruction supersedes appointments-per-day configuration. Active onboarding and management now expose business operating days/hours, ?How many jobs can you handle at once?? and ?Offer appointment times every?. Each service keeps its own duration and price. Adopting the revised schedule preserves those durations and existing buffer commitments; it does not silently convert buffers into service duration. Duplicate available-day controls, manual first starts, daily counts, legacy pool selection and separate buffer controls are removed from these interfaces. Existing legitimate notice/buffers, exceptions and blocked periods remain enforced.

`Hours.startIntervalMinutes` is an additive field in the existing JSON document contract. Starts are generated from each business opening window, spaced by this interval, and rejected if the full service/occupied interval cannot fit or shared capacity is exhausted. Legacy daily counts, first starts and duplicate weekly service-day windows are inert for future generation. Legacy spacing is read deterministically Monday through Sunday when no explicit interval exists, with the previous 15-minute grid as fallback. New authenticated saves remove the obsolete `appointments` object from the active resource document. No bulk rewrite or production data operation is performed. Existing allocation, accepted payment and confirmation facts are preserved. Published legacy businesses consolidate through the retained-resource adoption transaction on an explicit Save Changes action; original legacy scheduling facts remain archived.

All service booking and public availability paths resolve the same canonical business resource; before a shared resource has been explicitly assigned, the first tenant resource by ID is used consistently. Historical service allocations from other pools are projected onto it without changing their records. Directory availability follows the same canonical selection and projection. New resources, overrides or browser controls cannot authorize an over-capacity checkout.

Manager previews use an owner-authorized, CSRF-protected, rate-limited read-only endpoint, including unsaved hours/interval/capacity overrides. The selected persisted service configuration stays server authoritative. Time-zone changes refresh previews without resetting unsaved schedule settings. The editor displays persisted service minutes directly and does not add retained buffers a second time. Actual held and confirmed allocations are included. Stale preview responses are ignored, changed service configuration triggers a refresh, and pending/error states do not claim availability. Dated weekday headings distinguish the upcoming preview dates; available starts are alternatives, not promises that all overlapping times can be booked simultaneously. Customer calendars and previews use the same eligibility generator. Repeated DST hours retain both independently disambiguated UTC occurrences and distinct labels; nonexistent local times are excluded.

## Shared-worker capacity verification

Server checkout resolves the canonical business scheduling resource (the first tenant resource by ID before explicit adoption), queries overlapping active allocations across offerings, and checks capacity before inserting a hold. PostgreSQL transactions use tenant-scoped advisory locks, serializable isolation and bounded serialization/deadlock retries. Payment confirmation promotes the same unexpired hold rather than inserting another allocation; durable payment-event identity deduplicates replay. Legacy service obligations are projected onto the shared schedule after adoption without rewriting their historical allocation facts. Full calendar entries may remain visible with zero remaining capacity; they cannot authorize a server checkout.

Additional regression coverage exercises an 11 AM-2 PM confirmed Fries booking, blocked overlapping starts for Fries/Flipping/Frying before and after shared-schedule adoption, valid adjacent boundaries, six simultaneous cross-service checkout attempts, repeated idempotent checkout and five concurrent payment-event replays. Executed results are recorded below after completion. No capacity algorithm is changed merely to satisfy a calendar presentation.

## Policy, schema and operations

Current Terms and checkout wording remove platform-managed rescheduling and explain account closure. December 21 Terms/privacy consent and appointment-disclosure versions are appended. Historical Terms pages, consent releases, disclosure text, financial snapshots and accepted policy evidence remain intact; refund amounts/rules are unchanged. No legal review is claimed.

No Prisma schema, migration, dependency or environment change is required. All 15 historical migrations remain byte-for-byte unchanged. The new operation kind uses the existing indexed operation/outbox infrastructure. Financial jobs remain bounded and tenant locked, and external provider operations stay outside database transactions. Existing refund/worker/provider/payment gates are not changed. For a later owner-authorized rollout, keep web and financial-worker releases compatible with the new disclosure/consent versions and closure-reconciliation kind. Historical releases remain readable by the new code; older code does not understand new disclosure versions or the new JSON interval field. Prefer forward repair and do not blindly roll back after new transactions. No payment/provider gates are changed.

Missing-payment closure refunds remain durable until evidence is reconciled; operators must monitor and resolve ambiguous historical payments rather than fabricate payment identity. Existing failed jobs/refunds retain their administrative recovery path.

## Owner-run production inspection

Run `scripts/Read-Production-Schedule.ps1` with Windows PowerShell and installed psql 17. It prompts locally for the authorized external Render host/port/database/user and uses psql's masked password prompt. TLS uses verify-full and the existing CA file. A repeatable-read READ ONLY transaction plus default_transaction_read_only, statement timeout, lock timeout and ROLLBACK bound the query. Reads are limited to the exact bobsburgers slug and its business/offering/resource scheduling fields; The owner account is joined only for explicitly whitelisted onboarding scheduling fields, to detect stale setup-duration snapshots; no account identity/contact/credential fields or request/customer/token/payment rows are selected. Process-local connection settings are restored in finally. No production connection is initiated by the agent. Do not paste credentials into chat or save output in Git.

The owner supplied the resulting scheduling facts described in item 5; the agent did not connect to production or receive credentials. The receipt reports durations, buffers, notice, business hours, resource availability/generated starts, capacity, legacy adoption, owner setup duration snapshots and draft/published equality. There is no independent persisted travel-time field. Preview service/fulfillment choice is browser state, so confirm the selected UI fulfillment separately. A local PostgreSQL SQL-syntax/read-only check is included in acceptance; a local TLS=false result is expected only for the disposable loopback cluster, never for the owner's production connection.

## Verification

All resource-intensive suites ran sequentially with provider traffic blocked and synthetic data only. Actual provider interoperability is not claimed.

**Final full regression: 673/673 passed, zero failures/skips/cancellations**, recorded in `shared-regression-final.log` (555.67 seconds).

- Strict TypeScript and whole-project ESLint with zero warnings passed on the final application source. Both Prisma schemas validated and Prisma Client generation passed. Production webpack build passed with 35 static pages, semantic TypeScript and runtime tracing. Both HTTP smoke suites passed against the built application.
- Shared scheduling/December 21 PostgreSQL acceptance: **23/23 passed**, including six competing cross-service checkouts, one confirmed allocation, four idempotent checkout replays, five concurrent copies of one payment event, two-worker capacity, blocked overlapping starts, legacy-pool obligations, immutable snapshots and closure/refund reconciliation. These are concurrent service calls through actual PostgreSQL connections (four-connection pool), not an independent-process stress benchmark.
- PostgreSQL directory acceptance: **19/19 passed**, including actual indexed SQL, public privacy, legacy allocations, ordering/pagination and 100/1,000/10,000 synthetic-business benchmarks. Both disposable PostgreSQL 17 clusters used restricted application roles and verified loopback host, nonce and system identity; migrations, historical boundaries and schema drift checks passed. Both clusters stopped and their owned storage was removed.
- Affected application regression: **172/172 passed**. Later sandbox durability regression: **40/40 passed**, including a sentinel file timestamp proving read-only transactions do not replace persisted state. The final full rerun passed 673/673 after the last business-hours validation correction.
- Browser acceptance: **33 WCAG A/AA scans**, zero violations or page errors, at 320/390/430/1280px plus emulated touch at 390px. Verified concise management actions, removed rescheduling, one weekday group, immediate selection colors, duration normalization, removal of count/first-start/duplicate-day controls, three-hour display and seven starts, saved one-hour display after refresh and nine free-day starts, actual occupied windows omitted on other days, 90-minute interval save/reload, server previews refreshed for Los Angeles and Chicago time zones, anonymous preview override rejection, automatic live content, closure with an outstanding mock-paid appointment/refund and session revocation. The final run used **zero transport retries**. Browser and server cleanup succeeded.
- PWA checks passed: no manifest, installability, console or responsive issues. Native/iOS events are simulated; physical installation is not claimed.
- Final mobile and desktop captures were visually reviewed. Current screenshots are under `artifacts/dec21-refinements/browser/`; generated evidence remains ignored.

### Preserved failures and successful corrections

- Earlier pre-revision work passed 42 targeted and 59 policy/checkout tests. Original full regression `regression.log`: **658 tests, 656 passed, 2 failed**, followed by **113/113** affected and **47/47** preview regressions. The failed assertions expected saved content to remain unpublished and the current Terms date to remain December 9; updated assertions retain initial-publication, mismatch, suspension and archived-policy guards. An interrupted earlier run is retained as `regression-interrupted-pre-policy.log`.
- Initial local SQL order/target failures are retained as `postgres-initial-harness-order.log` and `postgres-second-query-target.log`; neither involved production. Earlier successful PostgreSQL runs (9, 12 and 13 tests) are historical intermediate evidence. A trailing-space fixture expectation was corrected to match existing normalization; `unit-initial-whitespace-fixture.log` is retained.
- Pre-revision item 5 follow-up passed 28 targeted tests and 14 PostgreSQL tests. Optional indexed-access TypeScript errors in the new test were corrected; `item5-types-initial.log` is retained. `item5-browser-initial-save-transition.log` sampled the existing 140ms save-color transition; the assertion now waits for its final CSS value, without relaxing immediate weekday-state checks.
- The first extended capacity test reused one browser for more than ten attempts and hit the intentional abuse limit. It now uses distinct browser-bound capabilities for distinct simulated customers; rate limits were not weakened. `capacity-tests.log` preserves that failed attempt.
- First shared targeted invocation: **33 tests, 32 passed, 1 failed** on an obsolete stored-count shape. First shared full invocation `shared-regression.log`: **669 tests, 664 passed, 5 failed**. Four fixtures relied on independent pools, manual first starts or daily-count/duplicate-day limits superseded by the approved model. One real regression suppressed the second DST repeated-hour occurrence; both UTC occurrences were restored. The affected rerun passed 172/172.
- A later full invocation `shared-regression-final-initial-business-hours.log` completed **673 tests, 672 passed, 1 failed**: empty business hours triggered an obsolete duplicate-availability error before the correct business-hours message. Removed that redundant guard; business hours remain mandatory for every fulfillment method. The unchanged assertion and **26/26 onboarding-repair tests** passed afterward. The subsequent clean full rerun passed 673/673; TypeScript, full lint, production build and both HTTP suites were repeated. Prior browser/PWA and PostgreSQL results remain valid because this final correction only removed an obsolete invalid-configuration guard; the verified valid flows and persistence logic were unchanged.
- `shared-postgres-initial-calendar-timeout.log`: **22 tests, 21 passed, 1 failed**. Calendar expansion inside a read transaction exceeded its unchanged 15-second timeout. Expansion now runs after the read snapshot transaction closes; immutable local time parts use a bounded 4,096-entry cache. The entire corrected multi-service blocking case completed in 11.76 seconds; the competing-checkout/replay case in 3.73 seconds. These include fixture setup and multiple operations, not individual-request latency or a production load test. PostgreSQL rerun passed 23/23.
- Browser failure logs retain the obsolete weekday label, a connection reset, exact time-zone label/promise handling and Windows sandbox EPERM attempts. Read-only sandbox transactions unnecessarily replaced `state.json`; they now skip persistence, with bounded transient lock/rename retries and cleanup. No transaction callback or mutation is replayed. A test-only API read can retry once after ECONNRESET only if local health succeeds; the final browser run needed no retry. Time-zone lookup now targets the native field, and all response waits are awaited so failure cleanup executes. Final browser acceptance passed all 33 scans.

### Directory measurements

Fresh local PostgreSQL 17, Windows, restricted role, synthetic rows, post-load ANALYZE, warm cache, three measured iterations after warmup. Each search returned 20 unique, correctly paginated public rows using five SQL queries:

| Businesses | Offerings | Median search latency |
| --- | --- | --- |
| 100 | 200 | 75.72 ms |
| 1,000 | 2,000 | 119.77 ms |
| 10,000 | 20,000 | 150.79 ms |

Full measurements: `artifacts/discovery-11/performance.json`. Candidate-query EXPLAIN ANALYZE/BUFFERS plans are saved alongside it; the whole search latency includes all queries. These are local warm-cache measurements, not Render throughput guarantees.

## Final scope and cleanup

The final revised scope contains **46 intended source/test/documentation files**. Only these reviewed files are included in the release commit. No Prisma schema, migration, dependency, environment, provider configuration or payment-gate file is changed. All **15 historical migration SHA-256 checksums remain unchanged**. Historical Terms/disclosures and December 20 reports remain preserved. Generated test evidence, synthetic sandbox stores and browser assets remain ignored. Credentials and private customer records are excluded. Final hash, bundle, trace and process checks are recorded in `artifacts/dec21-refinements/scope-audit.json`. All 65 client JavaScript chunks were scanned without private-configuration-name matches; four smaller-OCR/worker trace entries exist on the actual `/api/media` trace. No owned test server, headless browser, OCR child or disposable PostgreSQL process remained after cleanup. Historical text comparisons account for normal Windows CRLF checkout normalization; migration checks compare raw bytes.

Calendar reads load scoped snapshots and release their database transactions before expansion. Allocation/confirmation locks and serializable enforcement remain intact. Production never falls back to the local file repository. Its Windows contention fix is for explicit local sandbox use only. No original checkout, RF/RFL, production record, environment setting or release gate was modified.

## Approved release preparation and deployment instructions

Final release audit verified all 46 files against the hashes recorded with successful validation; application and test source was unchanged. Only this report was updated for the new release authorization, so successful checks are reused. Original failure logs and affected successful reruns remain documented above and in ignored local evidence. Credential-pattern, client-bundle, generated-artifact, policy-history and raw migration-checksum checks passed. No additional release-scope defect was identified.

Fetched production main was exactly the implementation baseline `f025793035b5fe11a5531c5ba78363e3acc8c7ad`; no unrelated upstream changes required integration. The release commit is the commit containing this report, titled `Simplify shared scheduling and business management workflows`. Push its HEAD directly to `refs/heads/main` using a normal fast-forward push, preserving the original checkout and its local main. The final execution response records the exact resulting commit and remote verification.

For manual Render deployment:

1. Select the exact pushed commit reported in the release response. Do not alter Auto-Deploy, environment configuration or payment gates.
2. No new migration, schema change, backfill or database command is required by this release. All 15 historical migration files are unchanged. This source audit does not independently certify the current production migration ledger; retain the existing read-only migration verification prerequisite if production database state has changed since its last successful inspection.
3. Keep the web service and financial worker on compatible code supporting the December 21 consent/disclosure versions, `Hours.startIntervalMinutes` and `ACCOUNT_CLOSURE_REFUND` reconciliation. Do not leave a separately deployed worker on an incompatible historical version.
4. Check health/readiness and the production acceptance items below after manual deployment. Monitor notification/refund failures and account-closure contact-review operations through the existing protected operational paths.
5. Prefer forward repair. Older readers reject the new JSON interval/policy versions after a new save/transaction; do not blindly roll back or restore an old database snapshot that would erase financial or closure history.

## Remaining acceptance

No known local implementation blocker remains after the executed checks. Production acceptance below is still required; production readiness is not declared.

- After an owner-authorized release, confirm the live editor shows Fries at its unchanged 180 minutes and the preview explains seven starts. If the owner wants a one-hour Fries service, that is a deliberate owner configuration change; this assignment does not perform it.
- Verify actual notification/refund delivery and reconciliation with authorized provider acceptance; local tests use mocks only. Historical customers without email require separate contact follow-up.
- Verify real Android/iOS touch and pickers, manual screen reader behavior and production browser refresh.
- Retain Render/Linux 512 MiB OCR/cold-start/load acceptance from December 20. OCR engine/model/limits are not changed by this phase.
- Review retention/privacy requirements and same-email re-registration limitations. Account rows and unique slugs are retained; closure is not complete erasure. Rollbacks must remain deletion-aware and understand new policy versions.
- No deployment, existing/remote database mutation, real payment, provider operation, environment/gate/DNS/Render change, RF/RFL or original-checkout modification is performed.

## Screenshot evidence

Synthetic local captures (ignored, not committed):

- `artifacts/dec21-refinements/browser/fries-three-hours-390.png`: saved 180-minute service and seven-start explanation.
- `artifacts/dec21-refinements/browser/fries-one-hour-persisted-390.png`: reloaded one-hour service and nine starts.
- Matching 320/430/1280px captures are in the same directory; mobile three-hour and desktop one-hour captures were visually inspected.

## Modified-file inventory

- `app/api/core/route.ts`
- `app/globals.css`
- `app/terms/page.tsx`
- `app/terms/versions/2026-12-21/page.tsx`
- `components/core/AccountDeletion.tsx`
- `components/core/AppointmentControls.tsx`
- `components/core/Confirmation.tsx`
- `components/core/Dashboard.tsx`
- `components/core/GeneratedSchedule.tsx`
- `components/core/JobControls.tsx`
- `components/core/ManagementForms.tsx`
- `components/core/PublicationPanel.tsx`
- `components/core/QuoteDashboard.tsx`
- `components/core/SetupFields.tsx`
- `docs/DEC21_PRODUCTION_REFINEMENTS.md`
- `docs/OPERATIONS.md`
- `lib/core/account-deletion.ts`
- `lib/core/appointment-capacity.ts`
- `lib/core/appointments.ts`
- `lib/core/availability.ts`
- `lib/core/booking.ts`
- `lib/core/business.ts`
- `lib/core/discovery-availability.ts`
- `lib/core/discovery.ts`
- `lib/core/model.ts`
- `lib/core/onboarding.ts`
- `lib/core/repository.ts`
- `lib/core/site-calendar.ts`
- `lib/core/time.ts`
- `lib/core/validation.ts`
- `lib/domain/onboarding.ts`
- `lib/domain/ports.ts`
- `lib/domain/schedule-preview.ts`
- `lib/policies/booking-consent.ts`
- `scripts/Read-Production-Schedule.ps1`
- `scripts/dec21-refinements-browser.mjs`
- `scripts/phase3-smoke.mjs`
- `scripts/worker-onboarding-postgres.mjs`
- `tests/appointments.test.ts`
- `tests/core.test.ts`
- `tests/dec21-refinements.test.ts`
- `tests/discovery.test.ts`
- `tests/final-production-dec20.test.ts`
- `tests/onboarding.test.ts`
- `tests/policy-consent.test.ts`
- `tests/public-experience.test.ts`
