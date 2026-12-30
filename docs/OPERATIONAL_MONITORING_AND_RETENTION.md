# Operational monitoring and attachment retention

This extends the uncommitted Assignment 30 release, based on `e09b098`. No production activation is performed. Production remains retention **preview**, indexing off, geography writes paused, previous policy writer, email reuse enabled. Keep the existing administrator identity grants.

## Approved attachment policy

Execution now requires `JOBFRAY_RETENTION_POLICY=operational-v2-quote-attachments-30d`. `operational-v1` is accepted for nondestructive preview/disabled configurations, but cannot authorize execution. This is an expanded attachment-only policy, not approval to erase quote histories or personal/business records.

| Attachment category | Eligibility | Protection |
|---|---|---|
| Active/actionable quote | Never eligible while actionable | Upload expiry alone cannot authorize deletion |
| Expired quote | At or after authoritative quote expiration plus 30 days | Expiration is the current response/submission expiration, not creation time |
| Declined quote | At or after the unique immutable `FREE_QUOTE_DECLINED` audit event plus 30 days | Account closure, archive, cancellation and guard timestamps are not decline evidence |
| Missing/ambiguous terminal event | Retain; report protection reason | No reconstructed historical timestamp |
| Converted quote | Existing confirmed-booking rules | Minimum 180 days, receipt/reissued access, appointment and financial protections |
| Shared/referenced attachment | Every reference must permit deletion | Bounded-reference scan overflow retains media for review |
| Dispute, claim, investigation, retention hold, unresolved payment/refund | Retain | Existing conservative business-wide holds take precedence |

An expired conversion request can stop protecting terminal quote media only with explicit v2 DONE/UNPAID Checkout evidence, no confirmation, expired original/reissued receipt access and no unresolved protective state. Missing or legacy ambiguous payment evidence remains protected. The terminal 30-day clock is not extended by an unrelated upload expiry.

Quote responses, amounts, identity relationships, payment/refund/reconciliation history, consent, audits, appointments, reviews and retired subdomains remain outside cleanup targets. Resolved investigation records without an approved closure lifecycle remain conservative holds. Account deletion alone does not override these protections.

Existing Cloudinary cleanup remains namespace-checked and tenant-locked, claims irreversible attachment fences transactionally, performs provider I/O outside transactions, and removes metadata only after provider acknowledgment. Already-committed v1 jobs can continue only within their original eligible scope; v1 jobs cannot gain the new terminal-quote authority. Unreviewed jobs escalate rather than silently acquiring permission.

On a policy-version or mode change, prior sweep results are cleared rather than relabeled as new-policy evidence, and cursors restart for independent review. Preview persists only aggregate progress, bounded sweep results and cursors. It never queues provider deletions, deletes records, redacts bodies or calls Cloudinary. Eligible media are grouped by policy reason, including `TERMINAL_QUOTE_ATTACHMENT_30D`, so the new scope is independently reviewable. Reported sweep counts are **not a whole-database inventory**.

## Monitoring architecture

The existing authenticated minute financial worker remains the only scheduler. Completion is fenced by its current lease token. Repeated or older successfully processed scheduler timestamps are skipped. The worker completion is committed before optional heartbeat delivery. Idle financial cycles are valid; failed, skipped, unauthorized, read-only, nonfinancial and stale executions cannot send a success heartbeat. Individual business-operation failures remain separate incidents and do not suppress a genuinely completed cycle.

New fixed-key operational rows use the existing `JfOperation` operational-job contract: `OPERATIONAL_HEALTH`, `OPERATIONAL_HEARTBEAT`, `OPERATIONAL_INCIDENT`, and `OPERATIONAL_DELIVERY`. No financial facts are repurposed. There is one row per finite condition with at most four prior episodes, no customer data or provider response bodies, and immutable audit transition evidence. No schema migration, permission expansion, new Render service, dependency or mandatory subscription is required. The existing kind/state/availableAt index and primary-key lookups support bounded work.

| Private server variable | Default / purpose |
|---|---|
| `JOBFRAY_BETTERSTACK_HEARTBEAT_URL` | Unconfigured; the owner's existing financial heartbeat URL |
| `JOBFRAY_BETTERSTACK_INCIDENT_WEBHOOK_URL` | Unconfigured; dedicated incoming-webhook integration secret URL |
| `JOBFRAY_RETENTION_MODE` | Existing disabled default; preserve production preview |
| `JOBFRAY_RETENTION_POLICY` | Deliberate execution authorization for the reviewed policy above |
| `JOBFRAY_RETENTION_BATCH_SIZE` | Optional 10, integer 1–100; requires preview measurement before increasing |

Existing required financial gates remain `JOBFRAY_WORKER_MODE=financial`, `JOBFRAY_DATABASE_ENABLED=1`, `JOBFRAY_RELEASE_DB_VERIFIED=1`, `JOBFRAY_PRODUCTION_PROVIDERS=1`, `JOBFRAY_PROVIDER_OPERATIONS_ENABLED=1` and `JOBFRAY_RELEASE_PROVIDERS_VERIFIED=1`. Preserve existing `JOBFRAY_REFUND_PROCESSING_ENABLED=1` authorization, `JOBFRAY_WORKER_KEY` and trusted-ingress configuration; do not copy their secret values. See [existing infrastructure operations](INFRASTRUCTURE_OPERATIONS.md) and [Cloudflare/Render operations](CLOUDFLARE_RENDER_INFRASTRUCTURE.md). The existing Cloudflare scheduler supplies a fresh millisecond `x-jobfray-scheduled-at`; the alternate manual HTTP caller does not generate a scheduled heartbeat.

Do not use `NEXT_PUBLIC_` credentials. Documentation and fixtures must use synthetic placeholders, never a real URL. The integration accepts only HTTPS Better Stack `incidents.betterstack.com` or legacy `uptime.betterstack.com`, with the exact heartbeat or incoming-webhook API path, a single token segment, and no credentials/query/fragment/nondefault port. Redirects fail. Monitoring uses native HTTPS with certificate verification forced on, bypassing Next.js fetch URL tracing and caches. Do not enable unredacted request-URL collection for these endpoints in any future APM agent. Each monitoring HTTP request has a one-second timeout, no response-body logging and no inline retries. No DB transaction is held during requests. Provider Retry-After cooldowns are honored with a bounded maximum of 24 hours. The cooperative financial deadline reserves 2.5 seconds for observation/delivery; a provider call already in flight may still extend cooperative targets. Preserve scheduler HTTP timeout headroom and monitor actual durations.

External incidents are independent of Resend. One incident transition is attempted per cycle, with critical financial/worker/email conditions selected before noncritical cleanup/backlog conditions. Stable random episode IDs are mapped to Better Stack Alert ID, making retries after lost responses deduplicable. Delivery has a global lease, bounded exponential backoff (up to an hour), and fenced completion. Unchanged active conditions do not resend every minute. A retention pause does not count as recovery from a failed sweep. Enabled retention without recent sweep evidence displays unavailable and becomes an overdue incident after a three-hour activation grace period. Recovery requires three complete healthy observations over at least two minutes. Missing/incomplete observations cannot establish recovery. Recurrence gets a new episode after prior recovery delivery is ordered. Better Stack owns acknowledgment and escalation; local delivery failure is visible but does not recursively generate external incidents.

## Detection and response

| Condition | Trigger | Owner response |
|---|---|---|
| Financial processing | Terminal reconciliation/recovery failure or non-DONE financial attention | Admin > Financials > Reconciliation; inspect existing evidence, never create a replacement charge |
| Refund failure | Authoritative FAILED refund | Admin > Financials > Refunds; use existing authorized recovery, preserve original idempotency identity |
| Financial delay | Stale financial lease; overdue scheduled recovery >30 minutes; refund or historical-verification queue age >48 hours | Investigate provider timing; delay is attention, not proof a legitimate pending refund failed |
| Email provider | Authorization failure or three consecutive genuine provider-attempt failures | Admin > System; verify sender/key/provider health; do not treat acceptance as inbox delivery |
| Email backlog | Sampled eligible pending/sending work overdue >10 minutes | Check scheduler, retries and provider; preserve recipient identity checks |
| Exhausted email recovery | Terminal provider/recovery classifications including uncertain delivery | Review individually; no blind resend after idempotency expiry |
| Cleanup backlog growth | Three increasing complete samples, at least 50 pending jobs and oldest due work >1 hour; or capped sample sustained >1 hour | Review queue age and selection capacity; this is not a whole-media inventory |
| Media cleanup | Exhausted deletion, >=3 failures in a sampled pending job, or sampled pending deletion >24 hours | Verify Cloudinary permission/namespace; retry through existing durable job |
| Retention | Three consecutive sweep failures or >3 hours since recorded completed sweep | Keep preview/disable execution, inspect cursor and hold reasons; protected records are not incidents |
| Worker execution | Unexpected current fenced worker failure | Check scheduler, DB admission and provider health; independent heartbeat detects total worker silence |

Email-attempt streaks use serialized **completion order** at the actual production email adapter call, not outbox selection, cached idempotent delivery, push attempts, browser requests or quarantine skips. A provider acceptance resets the streak. Recipient-specific rejection neither fails nor heals platform health. Sender-configuration and authorization failures remain latched until an actual provider acceptance is recorded. The Resend adapter inspects at most 4 KiB of a rejected request response to distinguish explicit recipient and sender-field failures, then discards all private text; unknown invalid-request failures remain individual review rather than a critical platform-wide incident. See the [Resend error reference](https://resend.com/docs/api-reference/errors). Expected stale-recipient security quarantine is not a platform-wide incident. No inbox-delivery claim is made without delivery evidence. Unknown provider/network failures are sanitized; invalid request/recipient rejections remain individual support review rather than a critical platform outage.

Queue samples are bounded lower bounds, not exact whole-platform counts. Oldest refund times in existing sampled health can miss an unsampled older refund. Massive backlogs or unresolved historical classification still require existing paginated financial reports. This implementation does not promise exhaustive instantaneous detection across millions of rows. It adds no provider requests per payment or dashboard refresh.

## Better Stack setup (owner, after deployment)

1. Keep the existing heartbeat expected every minute, grace four minutes. Put its private URL into the server-only heartbeat variable through Render. No API token is needed to ping that secret URL.
2. In Better Stack, Integrations > Importing data > Incoming webhook > Add, create a separate JobFray operational integration. Confirm that the existing plan includes incoming webhook integration and independent email alerts. Do not purchase a plan implicitly. If unavailable, leave the incident variable unset, use durable Admin > System visibility and obtain explicit approval for an alternative. Existing uptime/heartbeat monitors continue independently.
3. Use the dashboard's sample-data preview, not a live incident, to map JSON `incident.id` (whole value) as Alert ID for both creation and resolution, `incident.title` as Title, `incident.description` as Cause, `incident.severity` as metadata. Create on exact `incident.status = alert`; resolve on exact `incident.status = resolved`. Leave automatic acknowledgment disabled. Do not strip part of the ID. Set provider recovery period to 0 because application hysteresis already applies.
4. Configure existing independent email routing. Configure critical reminders no more often than hourly, noncritical no more often than daily, using provider escalation where the existing plan allows it. The app does not add duplicate reminder sends.
5. Put the generated private webhook URL into `JOBFRAY_BETTERSTACK_INCIDENT_WEBHOOK_URL`. Do not place it in shell history, screenshots, documentation, client variables or logs. Validate dashboard status without displaying the value.
6. Confirm a genuine next financial cycle records completion and heartbeat acceptance. Acceptance is an HTTP acknowledgment, not proof that the provider sent an alert. Separately authorize an owner-only incident/recovery drill after deployment; none is performed locally against Better Stack.

Official references reviewed: [heartbeat protocol](https://betterstack.com/docs/uptime/cron-and-heartbeat-monitor/), [incoming webhook field mapping and recovery](https://betterstack.com/docs/uptime/incoming-webhooks/), [webhook API and plan-dependent attributes](https://betterstack.com/docs/uptime/api/create-incoming-webhook/), [current pricing](https://betterstack.com/pricing). Pricing advertises ten monitors/heartbeats and email/Slack alerts in its personal free tier; this does not establish the owner's commercial account entitlement or webhook/escalation limits. No new subscription is activated. At most 1,440 heartbeat requests/day plus bounded incident transitions/retries; confirm provider limits in the account. Respect 429 responses through the same bounded backoff.

## Retention activation (separate, destructive owner decision)

1. Preserve `preview` through deployment. Review terminal timestamp/protection reasons and representative assets, plus the newest bounded sweep. Review backups and restoration readiness; a DB backup cannot restore deleted Cloudinary assets.
2. Verify Cloudinary namespace, permissions, retry acknowledgment and supported missing-asset behavior with separately authorized owner-only acceptance. Review v1 committed jobs and any failed/unreviewed jobs.
3. Review the expanded v2 scope independently. Only after explicit approval set the v2 policy authorization and change mode to execute. Do not treat an old v1 authorization as approval.
4. Observe first hourly sweeps and per-minute provider draining, financial health and eligible/protected counts. Keep the default batch initially. Pause by setting mode to preview or disabled; already in-flight provider deletion can finish and is irreversible. Never remove attachment fences to undo a deletion.
5. Existing unapproved categories remain excluded: closed/cancelled quotes without authoritative eligible terminal evidence, failed notification-body erasure, abuse-operation erasure and uncertain historical assets. No new personal-information deletion policy is implied.

## Throughput and scaling

Selection remains hourly, default ten rows per category (five categories, maximum 50 examined per sweep) with a ten-second cooperative limit. Media cursor scans ten rows/hour, at most 240/day before protections and contention. Unvisited cursors survive cooperative deadlines. Provider deletion is deferred when insufficient time remains for its existing eight-second call bound. Provider draining is at most two jobs per minute (2,880/day), bounded separately; financial work always has priority. The optional batch size can raise selection to 100/category/hour after preview evidence, without adding infrastructure. At 100,000 media rows a full ten-row cursor pass is about 417 days; at 100 it is about 42 days, before contention. These are theoretical scan estimates, not deletion throughput. Defaults cannot guarantee a stable backlog at arbitrary growth. Provider-queue alerts do not inventory eligibility of media not yet visited by the cursor. Monitor candidate growth, complete cursor passes, oldest provider work, skip frequency and sweep duration before approving higher limits or a future indexed due-media selection design. Do not interpret expected protected assets as failed cleanup.

## Deployment and rollback

Deploy the combined 30/31 inventory without changing production flags, running a migration or changing the DB role. Preserve TLS, pool one/process and role budget two, trusted-ingress authentication, one-minute scheduler and existing financial/refund execution gates. Confirm `/api/admin?view=monitoring` rejects anonymous, unverified, deleted and unapproved identities. Admin > System never exposes secret URLs or provides configuration/retention execution controls.

Rollback only to an audited release with compatible email-retirement readers, ID-pinned administrator checks, historical-refund protections, consent readers and geography checkpoint support. Before rolling back from v2 execution, pause retention, wait for in-flight jobs, inspect committed deletion jobs, and deploy a reader that understands the v2 authorization/fences. Original e09 cannot be assumed to safely drain v2 deletion jobs. No rollback recovers physically deleted assets. Monitoring rows are ordinary operational jobs, ignored by old financial kind selectors; no historical financial record is rewritten.

Rotate monitoring secret URLs in Better Stack and update the corresponding Render variable. Preserve the same integration where supported. Replacing an integration does not automatically replay previously accepted active incidents; keep its existing routing until those incidents are resolved or explicitly transferred in Better Stack, and verify the replacement through a separately authorized owner-only drill. Never reset application delivery fences or financial records to force a replay. Treat a leaked URL as a credential incident; do not print it during troubleshooting. Unset only the affected integration to pause outbound monitoring without stopping financial work. Removing heartbeat configuration stops pings and will cause the external missing-heartbeat monitor to alert after its grace period; coordinate planned maintenance in Better Stack separately. Do not suppress a healthy worker heartbeat to signal an unrelated incident. Inspect sanitized acceptance/failure timestamps in Admin > System. A provider outage cannot change authoritative financial completion, repeat a payment or cause an automatic refund.

## Local evidence

Run locally from `C:\jobfray`, with no production credentials inherited. Never run acceptance suites from a production Render Shell:

```powershell
node --import tsx --test --test-concurrency=1 tests/operational-safeguards.test.ts tests/retention-reliability.test.ts
node scripts/worker-onboarding-postgres.mjs --operational-safeguards
node --import tsx scripts/phase6b/retention-performance.ts
```

These use isolated synthetic repositories, owned disposable PostgreSQL and mocked transports. The native HTTPS transport test explicitly mocks HTTPS/fetch and blocks unmocked sockets. Provider integration acceptance remains a separately authorized owner task. Do not simulate financial failures by inserting fake production payment/refund records.

Synthetic MemoryRepository preview measurements (not PostgreSQL/production): 100 media rows, batch 10: 19.42 ms; batch 100: 136.29 ms. 1,000 media rows, batch 10: 77.92 ms; batch 100: 484.94 ms. Process RSS samples 72.4-88.1 MiB, not a sampled peak or production capacity. Zero provider calls or destructive mutations. These support a configurable review path, not an automatic production increase.

See the final completion report and ignored `artifacts/assignment31-*` logs for actual commands/results. Local providers are synthetic only. Production routing, subscription entitlement, independent incident email delivery, Cloudinary destructive acceptance and real scheduler timeout behavior require owner verification; no production verification is claimed here.

## Combined Assignments 30/31 final local verification ? 12/30/2026

Base and HEAD remain `e09b0989999e67c3f7c64ecaf509b8fedc287763`. All execution used scrubbed child environments, owned disposable loopback fixtures and mocked application providers. Builds used the network guard, unreachable loopback DB configuration and disabled production execution/provider/indexing/retention gates. Checkpoint flags were child-process settings, never environment-file modifications. Builds and standalone TypeScript checks ran sequentially. Heavy suites ran sequentially.

| Command | Final outcome | Seconds |
|---|---|---:|
| `node --import tsx --test --test-concurrency=2 tests/*.test.ts` | 1179 passed; 0 failed; 0 skipped | 782 |
| `node --test tests/pwa-installation.test.mjs` | 38 passed; 0 failed; 0 skipped | 1 |
| `node --import ./scripts/verification-network-guard.mjs node_modules/next/dist/bin/next build --webpack` | Normal production build passed | 68 |
| `Same guarded build, child-only previous policy writer and paused geography` | Checkpoint production build passed | 79 |
| `node node_modules/typescript/bin/tsc --noEmit` | Passed separately after each build (10 s normal; 7 s checkpoint) | 7 |
| `node node_modules/eslint/bin/eslint.js . --max-warnings=0` | Passed; zero warnings | 45 |
| `node node_modules/prisma/build/index.js validate` | Valid existing schema | 1 |
| `node scripts/database-connections-postgres.mjs` | Passed; two-process budget and owned cleanup verified | 58 |
| `node --import tsx scripts/phase6b/retention-performance.ts` | Passed; four non-destructive synthetic measurements | 3 |
| `node scripts/http-smoke.mjs` | Passed | 4 |
| `node scripts/phase3-smoke.mjs` | Passed | 7 |

Full and production-only official-registry advisory commands both exited 0 with zero vulnerabilities: `npm.cmd audit --include=dev --registry=https://registry.npmjs.org --fetch-timeout=30000 --fetch-retries=0 --json` and the same command with `--omit=dev`. `npm.cmd ls --all --include=dev --json` exited 0. Its two pre-existing optional extraneous annotations (`@emnapi/runtime`, `@img/sharp-wasm32`) were not introduced or pruned by this release; package and lockfile remain unchanged.

### Disposable PostgreSQL

Each command below is a separate invocation of `node scripts/worker-onboarding-postgres.mjs` followed by its flag. Every suite used PostgreSQL 17, the restricted fixture role, all 15 approved migration identities/catalog checks and verified owned-cluster shutdown/removal. These **314 case executions overlap the main Node tests**, and are not 314 additional unique tests. Connection acceptance is a separate integration exercise.

| Flag | Cases passed | Seconds |
|---|---:|---:|
| `--operational-safeguards` | 70 | 144 |
| `--retention` | 7 | 62 |
| `--payments` | 47 | 219 |
| `--account-deletion-refunds` | 27 | 150 |
| `--email-reuse` | 21 | 144 |
| `--appointments` | 20 | 116 |
| `--lifecycle` | 7 | 62 |
| `--admin-dashboard` | 29 | 135 |
| `--dashboard` | 15 | 88 |
| `--discovery` | 19 | 263 |
| `--consent` | 10 | 70 |
| `--receipt-media` | 6 | 61 |
| `--quotes` | 36 | 197 |

The final mixed connection fixture measured 140 HTTP samples: median 284.06 ms, P95 1,224.40 ms and P99 1,320.55 ms. Peak application connections: two; extra process rejected; idle transactions after batches: zero; application connections after shutdown: zero. Lock contention recovered after one retry (2,397.14 ms). The 100,001-event indexed census/100-row queue page took 68.58 ms, but shared one booking and does not establish distributed provider or business throughput. The administrator SQL fixture measured 10,001 accounts/1,001 collected payments at 299 ms median/535 ms empirical P95 across five uncached samples, one connection, approximately 80 MiB RSS. No production capacity claim is made.

### Browser and responsive workflows

All commands below are `node scripts/<name>`. Only locally installed Chromium 159.0.8154.113 was exercised. The latest normal-mode suites recorded **664 accessibility/layout scan executions**; checkpoint administrator/consent repeats recorded another 138. These are scans of pages/widths, not unique functional tests. Earlier retries and duplicate runs are not added to those figures. Administrator coverage used 320, 375, 390, 430, 768, 1024, 1366x768, 1440x900 and 1920x1080. Other journeys used their defined mobile/tablet/desktop subsets. No physical device, Firefox, WebKit, Linux or production compatibility execution is claimed.

| Script | Final result | Seconds |
|---|---|---:|
| `admin-dashboard-browser.mjs` | PASS; 126 scans; zero violations/unexpected browser errors | 145 |
| `onboarding-browser.mjs` | PASS; 66 scans; six-step mobile/storefront/combined publication and legacy resume | 175 |
| `post-deployment-refinements-browser.mjs` | PASS; 42 scans; registration, visibility, resend/recovery | 64 |
| `post-deployment-management-browser.mjs` | PASS; 42 scans; management refinements | 86 |
| `worker-dashboard-browser.mjs` | PASS; 48 scans; private reviews/moderation/directory policy | 106 |
| `financial-hardening-browser.mjs` | PASS; 16 scans; preserved financial controls | 39 |
| `email-reuse-browser.mjs` | PASS; 28 scans; fresh identity and administrator isolation | 62 |
| `dashboard-public-browser.mjs` | PASS; 49 scans; dashboard recovery/public routing | 95 |
| `workspace-modernization-browser.mjs` | PASS; 18 scans; quote histories and protected conversion | 66 |
| `dec21-refinements-browser.mjs` | PASS; 88 scans; historical/in-progress protection and post-closure claim resolution | 227 |
| `checkout-recovery-browser.mjs` | PASS; 20 scans; safe payment recovery | 38 |
| `customer-lifecycle-browser.mjs` | PASS; 63 scans; cancellation, photos and privacy | 107 |
| `discovery-browser.mjs` | PASS; 30 scans; discovery and privacy | 42 |
| `free-quotes-browser.mjs` | PASS; 16 scans; full photo/response/consent/paid conversion and five-address budget | 43 |
| `policy-consent-browser.mjs` | PASS; 12 scans; normal consent compatibility | 28 |
| `pwa-browser.mjs` | PASS; 8 browser checks; no manifest/installability/console/responsive errors | 25 |
| `pwa-visibility-browser.mjs` | PASS; 33 mocked-shell route/visibility checks, zero failed | 10 |
| `admin-dashboard-browser.mjs (child previous policy writer)` | PASS; 126 repeated scans; explicit unverified/deleted/reused-email read-view denials | 156 |
| `policy-consent-browser.mjs (child checkpoint flags)` | PASS; 12 repeated consent scans | 34 |

The administrator tests exercise all operational status states, active/resolved/all incident filtering, long policy labels, eligible/protected reason counts, capped provider queues, simulated HTTP failures and successful retries. They verify every administrative read view denies anonymous/unverified identities, verified nonadministrators, stale deleted-administrator sessions and a fresh verified reused administrator email without a new account-ID grant. Desktop Overview remains one screen at both laptop sizes. Screenshots are synthetic diagnostic artifacts only and remain excluded from staging.

### Failed attempts, corrections and final release checks

Earlier attempts were retained in ignored diagnostics: restricted Windows Node startup failed before tests (native approved execution succeeded); early synthetic fixtures violated current service/SQL/quote contracts and were corrected without relaxing assertions; the new scheduled-request freshness gate exposed an old fixed-date test header, now covered by both fresh-success and stale-rejection assertions; a typed HTTPS mock header and a benchmark async entry point required development corrections. The old free-quote browser fixture omitted business hours, used a stale revision/retired form and confirmation labels, omitted required photographs/current consent, and raced the response transaction. It now uses deterministic timezones/dates, owned fixture storage, authoritative response waits and current UI flows while preserving its financial/privacy/geocoding assertions. A new administrator test selector was corrected to use the actual accessible incident combobox role. Final runs above all pass; failed attempts are not represented as successes.

The combined release inventory contains **56 entries: 33 modified, 23 new, no deletions**. All 38 initial Assignment 30 release paths remain included. Explicit Git/inventory comparison, source hashes, strict UTF-8/trailing-whitespace/EOF checks, credential-pattern inspection and `git diff --check` pass. No files are staged. The unchanged untracked `powershell_script.txt`, environment files, credentials, screenshots, logs, local database storage and generated output remain excluded. No Prisma/migration, package/lockfile or legal-policy archive changes were made. No live application provider requests, production database access, configuration changes, indexing activation, retention execution, commit, push or deployment occurred.
