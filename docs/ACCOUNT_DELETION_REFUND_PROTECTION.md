# Account deletion and historical refund protection

Assignment 28 incremental base: `228477aeae5dd2df1c4540db744091ecb3b88331`. No production access or provider mutations are part of this work.

## Classification and behavior

All comparisons use server time and persisted appointment instants (including the effective appointment document for historical reschedules), not browser time, local date labels or whether a worker clicked Complete. Production routes refresh server time at the cancellation decision after authorization/locking; account closure refreshes it for each appointment.

| Appointment facts | Account closure / job deletion | Booking-fee behavior |
|---|---|---|
| Confirmed, now strictly before start, no pending claim | Cancel transactionally; release capacity; queue customer notification; archive when individually deleted | Existing applicable recorded-fee refund authorization and durable recovery |
| Start <= now < end | Preserve appointment and allocation; account closure creates operator follow-up | No automatic cancellation/refund |
| Now >= end, still CONFIRMED | Preserve actual history; job deletion may archive only | No automatic cancellation/refund; never falsely mark completed |
| Completed | Preserve | No new automatic refund |
| Pending no-show claim, including later claims against completed appointments | Preserve claim/evidence and independent administrative review | Verified no-show review retains its existing refund path |
| Already cancelled/refunded | Preserve existing lifecycle and financial evidence | Existing idempotency; no second refund |
| Previously authorized refund or deferred cancellation refund | Keep processing independently of worker session and current appointment date | Do not invalidate an obligation solely because execution happens after start/end |
| Unconfirmed/uncertain payment | Existing coordinated Checkout closure, capacity protection, payment reconciliation and refund recovery | Unchanged |

The shared cancellation helper is used by account closure and individual job archival. Direct worker cancellation also rejects started appointments. Customer cancellation already stops at start and remains unchanged. Administrative legal/provider/discretionary refund authorizations and verified no-show review remain available; they do not require the retired worker to sign in. New deferred cancellation jobs retain the immutable cancellation-event version. Reconciliation validates future eligibility at that recorded authorization instant, not at delayed execution time; mismatched new evidence enters operator review. Existing legacy jobs and already authorized refunds retain their prior recovery contract. Payment reconciliation/refund execution, provider idempotency identities, leases and webhook handling are unchanged.

## Independent post-deletion resolution

Account retirement revokes worker access and website publication but preserves requests, receipts, claims, audits and payment/refund evidence. Protected customer receipts remain usable under existing expiry/revocation rules; customers can report a no-show after closure. Authorized administrators can recover expired receipt access through existing audited reissue controls.

Closure creates one `CLOSURE_APPOINTMENT_REVIEW` operation per in-progress appointment or pending claim. It appears in the existing authenticated operational console as FAILED/operator attention, not as an automatically retried financial mutation. The payload contains an internal request reference, classification and actor, not new customer contact information. No new scheduler is needed.

Pending claims must be decided through existing no-show review; the support acknowledgement control rejects bypassing a pending claim. Claim adjudication records the original review and closes the closure follow-up; refresh the operational console after reviewing a claim in the adjacent claims panel. For other in-progress resolution, the operator independently investigates, uses existing separately authorized refund controls if justified, then records support resolution evidence. Acknowledging the follow-up does not complete/cancel the appointment, release its allocation or issue a refund. It is not proof that a service was performed. Customer privacy, allocation retention and recorded history remain protected. Administrator content uses the existing wrapping utility so long operation/request references fit narrow screens. Support-resolution confirmation and success wording explicitly distinguish acknowledgement from financial processing.

## Policy and historical compatibility

The current Terms clarify that account closure automatically cancels future appointments only, while started/past appointments and pending claims are preserved for resolution. A new immutable December 29 snapshot and terms v7 / booking-consent v6 were added. Privacy remains v5 (December 28); cancellation/refund policy remains v3 (December 27). All earlier archives and evidence remain unchanged and readable, including December 28 consent v5 and the checkpoint's December 27 consent v4.

No historical appointment is marked completed, no prior refund is reversed, and no financial/audit evidence is rewritten. Already authorized obligations continue even if they originated under the earlier behavior. The two production refunds reported by the owner are not examined, changed or reversed locally. Any pending historically authorized refund needs owner review before deployment; this patch deliberately does not silently revoke authority or mutate historic evidence.

Owner/professional review is required for historical contractual interpretation and any customer communication. The correction prevents new automatic historical cancellations. It does not retrospectively adjudicate existing agreements or claims. New normal-release bookings use the existing consent checkbox with the new dated release; checkpoint mode intentionally continues its linked previous agreement. No new worker acceptance ledger or invented acceptance evidence is introduced. Assignment 27's mandatory-directory notice/reacceptance decision remains separate.

## Safe deployment and rollback

1. Take and verify a fresh database backup through the existing approved procedure; account for any production refunds issued since the previous backup. Do not restore a database snapshot to undo provider-side financial actions. Verify an independent, active, verified administrator account has access through the existing `JOBFRAY_ADMIN_EMAILS` allowlist; do not rely on the worker account being deleted for support access. Preserve the existing production checkpoint settings: `NEXT_PUBLIC_JOBFRAY_POLICY_WRITER=previous` and `JOBFRAY_GEOGRAPHY_WRITES_PAUSED=1`. Do not activate indexing or retention. Review queued authorized refunds, unresolved claims and currently in-progress bookings with separately approved read-only production procedures; never edit or reverse issued refunds to make records match the patch.
2. Commit/deploy only after owner authorization (not performed here). Build and deploy this corrected release in checkpoint mode first. The policy writer is build-time inlined and must match runtime. Preserve existing worker, Stripe, refund, notification and database connection gates. Drain old processes before permitting new account closures or appointment deletions: an old process still has the defect.
3. Verify future cancellation/refund behavior with an authorized controlled acceptance plan; verify preservation of started/past bookings, customer receipt/no-show access, operational attention and independent administrative claim handling. Keep financially required recovery running.
4. Retain this corrected healthy checkpoint artifact/configuration before activating normal geographic writes or the December 29 writer. An older checkpoint at 228477a has the financial defect and lacks the December 29 reader; it is not a safe general rollback target after this release writes new consent. Earlier deployment/configuration flags do not repair old code.
5. A normal release uses the current writer (or unset) and geography writes 0 only after the existing owner gates are satisfied. Roll back only to the newly retained corrected checkpoint with compatible readers, previous writer and paused geographic writes. Render rollback does not necessarily restore environment settings. If no corrected checkpoint is healthy, restrict new destructive actions and roll forward a compatible repair while retaining payment/refund recovery. Do not roll back data or rewrite recorded consent.

No Prisma/schema/migration, data backfill, new mandatory environment variable, Render service or recurring infrastructure subscription is required. Existing provider usage costs remain applicable. Both existing optional rollout controls are retained. No deployment, live setting change or activation was performed.

## Validation

Windows local verification, Node 22.20.0 and disposable PostgreSQL 17. No production or existing application database, live provider mutation, real email/push, indexing or retention activation was used. Provider and notification behavior was mocked. The following final results are actual executions, not production certification.

| Command | Final result |
|---|---|
| `node --import tsx --test --test-concurrency=2 tests/*.test.ts` | 1,049 passed; zero failed, cancelled or skipped |
| `node --test tests/pwa-installation.test.mjs` | 38 passed; zero failures/skips |
| `node scripts/worker-onboarding-postgres.mjs --account-deletion-refunds` | 27 passed |
| Same runner: `--appointments` | 20 passed |
| Same runner: `--payments` | 47 passed |
| Same runner: `--lifecycle` | 7 passed |
| Same runner: `--retention` | 7 passed |
| Same runner: `--consent` | 10 passed |
| `node --import ./scripts/verification-network-guard.mjs node_modules/next/dist/bin/next build --webpack` | Both previous-writer/paused-geography checkpoint and current-writer production builds passed |
| `node node_modules/typescript/bin/tsc --noEmit` | Passed sequentially after builds; final repeat after test corrections passed |
| `node node_modules/eslint/bin/eslint.js . --max-warnings=0` | Passed, zero warnings; final repeat passed |
| `node node_modules/prisma/build/index.js validate` | Valid schema; no schema/migration changes |
| `npm.cmd audit --json` | Exit 0; zero advisories |
| `npm.cmd audit --omit=dev --json` | Exit 0; zero production advisories |
| `npm.cmd ls --all --json` | Exit 0; dependency tree valid; manifests unchanged |
| `node scripts/http-smoke.mjs` | Passed public navigation, health, fees, isolation, indexing/robots checks |
| `node scripts/phase3-smoke.mjs` | Passed full synthetic HTTP registration, login, publication, booking/payment/receipt/calendar and security checks |
| `git diff --check` plus UTF-8/whitespace/EOF checks on tracked and proposed new release files | Passed |

The six selected PostgreSQL runs comprise 118 passing cases; these overlap Node coverage and are not an additional unique-unit-test total. Every runner initialized its own empty loopback cluster, checked all 15 approved migration identities/catalog boundaries and schema/role compatibility, then stopped and removed its owned cluster, including failed attempts. Existing transaction timeouts, constraints and immutable financial-table protections were not relaxed.

### Browser commands and actual scope

All commands below completed through their actual endings using isolated synthetic accounts, owned fixture stores and blocked live providers:

| Command | Recorded scans |
|---|---:|
| `node scripts/policy-consent-browser.mjs` with previous-writer build | 12 |
| `node scripts/dec21-refinements-browser.mjs` | 88 |
| `node scripts/workspace-modernization-browser.mjs` | 18 |
| `node scripts/policy-consent-browser.mjs` with current-writer build | 12 |
| `node scripts/checkout-recovery-browser.mjs` | 20 |
| `node scripts/customer-lifecycle-browser.mjs` | 63 |
| `node scripts/dashboard-public-browser.mjs` with synthetic operator fixture | 49 |

Seven completed runs, 262 recorded scans, zero tested accessibility violations or page errors. The affected deletion/support workflow was checked at 320, 375, 390, 430, 768, 1024 and 1440 pixels, plus 1280. Chromium/Playwright simulated viewports were used; Firefox, WebKit, physical devices and production integrations were not verified. Diagnostic screenshots were retained only in ignored artifacts; deletion and support views were visually inspected. Owned browser/server fixtures were cleaned up after successes and failures.

The expanded browser flow preserves two historical confirmed $3 appointments and an in-progress appointment with no automatic refund, preserves completed history, refunds eligible future cancellation, revokes the worker session and removes the website, accepts a protected customer no-show claim after closure, refuses support acknowledgement that would bypass a pending claim, and completes independent administrator review with an accurately pending refund. The original empty/occupied calendars and 60/75/180-minute scheduling checks remain intact.

### Baseline comparison and checkpoint configuration

Ignored diagnostic controls were generated from the exact `228477a` Git objects without modifying repository source: `node --import tsx artifacts/assignment28-before-reproduction.ts` produced two required refund records under the old account-deletion implementation and zero under the corrected implementation for two historical confirmed $3 appointments. No provider request occurred.

`node artifacts/assignment28-checkpoint-reproduction.cjs` repeated that comparison with `NEXT_PUBLIC_JOBFRAY_POLICY_WRITER=previous` and `JOBFRAY_GEOGRAPHY_WRITES_PAUSED=1` at deletion time: old implementation two refunds, corrected implementation zero, and account deletion remained available. Synthetic geographic preparation completed before the test applied its pause; the production pause safeguard was preserved. These diagnostic helpers are deliberately excluded from the release inventory.

The 27 new regression cases cover exact start/end boundaries, two historical production-like payments, 500 historical confirmed appointment records with zero automatic/deferred refund jobs, completed and previously refunded records, mixed future/history, independent post-deletion claim/support resolution, ordinary worker/archival boundaries, fresh server-clock decisions, duplicate/concurrent deletion and refund processing, delayed authorized recovery, original fees of $2/$3/$4/$5, one provider mutation across concurrent refund workers, and rejection of fabricated new deferred authorization versions. No past appointment was automatically marked completed.

### Failed attempts and corrections

Failures were retained and investigated, not skipped or suppressed:

- Early TypeScript found an explicitly undefined optional property in a synthetic request; the fixture now omits the property in accordance with exact optional types.
- A targeted test exposed a Windows editing-encoding error in a directory-disclosure expression; UTF-8 was corrected without changing the disclosure or business behavior. The four-file targeted run subsequently passed all 64 cases.
- The first new PostgreSQL run passed 17 and failed 8 because cloned fixtures reused an existing receipt hash. Fixtures now have distinct receipt identities; the unique constraint was preserved. Final expanded PostgreSQL run: 27 passed.
- The expanded browser fixture initially requested 60 minutes after the existing editor workflow saved 75 minutes. It now derives the saved duration; scheduling validation remains unchanged.
- The browser initially waited for an operator button inside a closed native disclosure. It now opens the relevant review summary before interacting; all later claim/refund assertions executed successfully.
- The first complete Node run passed 1,048 and failed one old expectation that worker cancellation after start should refund. That test now retains completed/no-show assertions and independently verifies post-start rejection with zero refunds and pre-start cancellation with a required refund. Full final rerun: 1,049 passed, zero failures/skips.
- The optional checkpoint comparison initially paused geography before an asynchronous shared synthetic fixture finished preparing. Awaiting fixture readiness before applying the pause corrected the diagnostic; the gate continued rejecting paused geographic writes as intended.

No dependency updates, environment-file edits, schema changes, migrations, historical financial/policy rewrites, staging, commits, pushes or deployments were performed. Production pending obligations and live administrator/provider readiness require the owner checks above. Existing authorized refunds remain processable; do not infer that deployment cancels previously queued obligations.

## Assignment 29 deployment addendum

The no-new-environment statement above describes Assignment 28 only. Assignment 29 adds staged email retirement and explicit administrator ID pins; use [the identity recovery runbook](EMAIL_REUSE_AND_ADMINISTRATOR_RECOVERY.md) for current deployment/rollback instructions. Email allowlisting alone no longer grants administrator access. Keep original administrator email eligibility for outstanding legacy refund authorizations; new bound audit evidence preserves new obligations through retirement/grant rotation. The appointment classification, preserved historical refunds and independent claim resolution described above remain unchanged.
