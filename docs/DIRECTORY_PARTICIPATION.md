# Mandatory directory participation - Assignment 27

This supersedes optional-directory wording in earlier implementation reports. The complete proposed release inventory includes the previous 26 refinements. No production action was performed.

## Eligibility and persistence

Every eligible published service business participates, regardless of the historical `directory` boolean. New profile and onboarding writes normalize that legacy field to true; publishing also sets it true. Missing/false client values cannot opt out. The boolean remains in stored documents because historical schema constraints require it; no migration or record backfill is required.

Production search retains the existing directory projection and adds an anti-joined, read-only fallback for published businesses missing from that projection. Consequently previously opted-out businesses appear without rewriting their records or executing database repair. Both branches use the same ranking, cursor, ZIP matching, service matching and safe public projection. The database materializes the compact candidate projection once per query so the planner cannot rescan the missing-row fallback per business; private business documents remain outside that materialization. This is a statement-scoped CTE, not a persistent materialized view, table or new background job. Results remain limited to 40 candidates per batch, five batches and 20 public businesses. The fallback may require additional database scans; the disposable discovery benchmark measures this separately. No private points enter public ranking, payloads or cursors.

Publication, published content, active eligible service offerings, valid public ZIP geography and a verified, nondeleted owner remain authoritative. Missing public geographic preparation still fails closed; private operating coordinates are never substituted as public anchors. Draft, unpublished, suspended and deleted businesses are excluded at query time; no asynchronous index refresh or cache expiration is required. Account deletion retains the suspended business row and permanently retired slug. Fresh queries after the lifecycle transaction commits exclude the business immediately. Already-delivered pages and requests that started before the commit cannot be recalled; customers must refresh those views, and final booking authorization still rechecks authoritative state. Directory inclusion does not enable external indexing. Existing robots/sitemap activation controls remain unchanged. Workers should refresh their dashboards after deployment to receive the new disclosure; cached old client payloads cannot restore an opt-out.

The owner confirmed that the two internal acceptance fixtures are already suspended. They remain excluded through their existing status, not through a name/ID allowlist or operator exclusion configuration. Every eligible published business participates without exception, including Bob's Burgers and Liberty Lawn Care. The owner plans to delete those two published test accounts during final production acceptance; no account has been deleted here. No names or IDs are hardcoded into production filtering.

## Privacy and policy release

Current Terms and the new immutable `/terms/versions/2026-12-28` snapshot disclose mandatory directory participation, approximate ZIP discovery, actual private-location Haversine eligibility, no private-coordinate disclosure, bounded address probing and residual binary-inference risk. Existing archived policies are unchanged. No cancellation deadline, refund rule, historical booking contract or recorded acceptance is rewritten.

The current writer uses terms v6, privacy v5 and booking consent v5, dated December 28, 2026. The cancellation/refund version remains v3 dated December 27. The reader registry retains all previous releases. New booking submissions must use the active writer; old accepted holds and uncertain/payment recovery use their recorded agreement. A stale new-submission form must refresh rather than silently accept revised terms. Existing paid appointments do not require payment/cancellation reacceptance solely for this directory release.

Existing workers, especially those who explicitly opted out, must receive a clear change notice and an owner/legal review of required affirmative reacceptance before their existing content becomes newly discoverable. Publishing a changed policy alone is not evidence of agreement. The current application has no universal worker-policy reacceptance ledger; this assignment does not fabricate such records, send notices, or claim legal compliance. Decide and retain actual notice/acceptance evidence through an approved process before deployment. FTC guidance warns against retroactively weakening privacy commitments without appropriate notice/consent: https://www.ftc.gov/sites/default/files/documents/public_statements/ftc-and-consumer-privacy-onward-and-upward/041028conprivparnes.pdf

The approved geographic rules and existing capability, geocoding, revision and distinct-address budgets remain unchanged. A binary eligibility oracle still creates residual inference risk; perfect location secrecy is not promised.

## Safe reader-first rollout and rollback

The old deployed commit 28b8f6a8125944ddab2f7717d6c625f7754291d3 cannot safely read the new empty-coverage geographic metadata or new consent evidence. Do not use that commit as a routine rollback after new-version writes begin. Do not rewrite geography, consent, migration ledgers or financial records to make it readable.

Two optional configuration controls provide an executable compatibility checkpoint:

- `JOBFRAY_GEOGRAPHY_WRITES_PAUSED=1` temporarily rejects new/changed geography before persistence. It preserves entered drafts and allows directory reads, existing appointment access, Checkout recovery, payment settlement, refunds and workers. It does not stop financial reconciliation. Default/unset or `0` permits normal geographic writes.
- `NEXT_PUBLIC_JOBFRAY_POLICY_WRITER=previous` compiles the December 27 writer while retaining readers for both December 27 and December 28 evidence. Default/unset or `current` compiles the December 28 writer. This nonsecret value is build-time inlined by Next.js: set it identically at build and runtime, and rebuild to switch. Never change only runtime configuration and assume an existing browser/server bundle changed.

Required sequence after owner authorization:

1. Resolve notices/reacceptance and confirm the internal acceptance fixtures remain suspended. Complete backup/read-only production checks under the existing release procedure. Preserve existing worker/provider gates, one-minute financial worker and connection budget; disable automatic deployment triggers while preparing the two stages.
2. Build and deploy the complete new release as the compatibility checkpoint with geography writes paused and the previous consent writer. Wait for all old web processes to drain before allowing settings edits. This checkpoint must contain all new readers, status-based directory behavior and financial protections; a build of the old commit is not equivalent.
If the first checkpoint deployment fails before normal writes are enabled, an older rollback requires read-only confirmation that no empty-coverage mobile geography or December 28 consent evidence has been written. Do not assume a configuration change alone proves that. After either exists, rollback must retain the compatible readers.

3. Verify checkpoint health, old receipts, original pending payments/refunds, worker execution, directory status eligibility, policy writer identity and paused-write errors. Preserve its exact reviewed commit/artifact and configuration as the rollback target. Existing private records and public responses must remain correct.
4. Only after the checkpoint is healthy and retained, build the normal release with policy writer `current` and unpause geography (`0`). Deploy under the existing connection-overlap limits. Verify the new browser and server agree on consent versions. Drain stale pages before new submissions; stale consent submissions correctly receive refresh/review errors. Existing recorded agreements still recover without being rewritten.
5. If rollback is required, pause geographic edits and configure the retained compatibility checkpoint with the previous writer before starting that artifact. Do not assume a platform rollback restores its old environment settings automatically. Roll back only to that compatible artifact and verify its compiled writer and runtime settings agree. Keep financial workers/reconciliation/refunds active. The checkpoint reads new geographic documents and new consent records written by the normal release; it does not revoke confirmed bookings or require new charges. New booking agreements created while rolled back use the checkpoint's explicitly linked previous policy.
6. Do not roll back farther than the compatibility checkpoint once new data exists. If the checkpoint itself cannot operate safely, restrict new customer submissions under the existing incident procedure and roll forward a compatible repair while preserving payment recovery. Never start a second independent payable session or alter historical consent to work around an outage.

This resolves rollback through a retained compatible reader, not by pretending the old binary supports new records. The actual Render checkpoint, provider behavior, notices and production fixture statuses still require owner verification. No live settings were changed. No new service, mandatory migration or recurring infrastructure subscription is required. Existing provider usage charges remain applicable.

## Local validation evidence

Assignment 27 final Node run: 1,021 passed, zero failed/cancelled/skipped. Separate PWA suite: 38 passed. HTTP smoke, application smoke and Prisma validation passed. Both compatibility-checkpoint and normal production builds passed; subsequent sequential TypeScript and ESLint (zero warnings) passed.

Commands executed through isolated, environment-filtering local harnesses:

- `node --import tsx --test --test-concurrency=2 tests/*.test.ts`
- `node --test tests/pwa-installation.test.mjs`
- `node --import ./scripts/verification-network-guard.mjs node_modules/next/dist/bin/next build --webpack` (previous and current policy writers, separately)
- `node node_modules/typescript/bin/tsc --noEmit`
- `node node_modules/eslint/bin/eslint.js . --max-warnings=0`
- `node node_modules/prisma/build/index.js validate`
- `node scripts/worker-onboarding-postgres.mjs` with separate `--mandatory-directory`, `--discovery`, `--consent`, `--payments`, and `--geographic-refinements` modes: respectively 14, 19, 10, 47 and 24 passing cases (114 selected cases total; repeated executions are not additional unique tests). Owned disposable clusters were stopped and removed.
- Browser scripts: `onboarding-browser.mjs`, `post-deployment-management-browser.mjs`, `policy-consent-browser.mjs` (both built writers), `checkout-recovery-browser.mjs`, `dashboard-public-browser.mjs`, `customer-lifecycle-browser.mjs`, `workspace-modernization-browser.mjs`, and `dec21-refinements-browser.mjs`: nine completed runs, 316 recorded scans, no tested accessibility violations or page errors. Chromium simulated viewports included 320, 375, 390, 430, 768, 1024 and 1440 pixels. Firefox, WebKit and physical devices were not tested in this assignment.
- `node scripts/http-smoke.mjs` and `node scripts/phase3-smoke.mjs`: passed, with mock providers and owned fixtures only.

Intermediate failures were investigated rather than excluded: a new Unicode test expression was corrected; an initially non-materialized fallback plan was aborted after quadratic rescanning was identified, then replaced by a statement-scoped materialized candidate CTE; policy browser phone/clipboard expectations were updated to the preceding refinements while retaining canonical telephone and clipboard-success assertions; the first full Node run had one stale current-policy date assertion (1,020 passed/one failed), corrected with an additional old-archive assertion; application smoke initially submitted the old consent tuple, corrected to the new current tuple while retaining all security/payment assertions. Final reruns passed.

Warm-cache isolated discovery measurements (three measured iterations, five queries, two services per business): median 75.83 ms at 100 businesses, 262.12 ms at 1,000 and 1,526.07 ms at 10,000. Prior refinement measurements were 68.74/214.28/1,192.93 ms. These synthetic measurements show added fallback/owner-check cost; they do not establish production capacity or 100,000-business performance. Query plans evaluated the candidate CTE once. Monitor directory latency and fallback population before considering an approved projection migration.

No production database, provider, configuration, indexing or retention activation was performed. Production statuses and provider behavior remain unverified locally. Historical migrations, schema, environment files and powershell_script.txt were not changed.

Assignment 28 supersedes the retained-checkpoint recommendation: deploy and retain the corrected refund-protection checkpoint before normal activation. Current terms/consent now link the December 29 release; all December 28 readers and archives remain supported. See [the incremental refund-protection runbook](ACCOUNT_DELETION_REFUND_PROTECTION.md).

## Assignment 29 rollback compatibility

Directory/geography checkpoint settings remain supported. After verified email retirement writes, a rollback must also retain the new retired-identity readers, notification recipient guards and explicit administrator-ID checks. The old 228477a/53d6a2e binaries are not compatible rollback artifacts. See [identity rollout and recovery](EMAIL_REUSE_AND_ADMINISTRATOR_RECOVERY.md). This does not activate directory policy acceptance, geographic writes, retention or external indexing.
