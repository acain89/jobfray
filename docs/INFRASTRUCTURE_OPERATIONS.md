# Infrastructure and maintenance operations

Current implementation, Assignment 5. Local code and isolated tests do not verify live Render, provider quotas, backups, prices or production throughput. No new paid infrastructure is required; required additional monthly infrastructure cost is **$0**. Future changes require separate owner authorization and current vendor pricing.

## Dependency maintenance

Targeted official-registry updates retained all direct versions and introduced no overrides. npm generated the lockfile integrity entries; do not hand-edit them. Full and production-only npm advisory checks reported zero advisories at local validation time. Advisory status can change; rerun both before release.

| Development package | Before | After | Introducing chain / advisory |
|---|---|---|---|
| cross-spawn | 7.0.6 | 7.1.2 | ESLint 9.39.4; critical/high advisory family including [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f) |
| semver | 6.3.1 | 6.3.2 | Babel core/compilation targets, eslint-plugin-import, eslint-plugin-react, node-exports-info; [moderate GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) |
| semver | 7.8.0 | 7.8.6 | is-bun-module through the Next ESLint import resolver; same moderate advisory |
| minimatch | 11.0.9 | 11.0.28 | @typescript-eslint/typescript-estree through Next ESLint TypeScript configuration; [low GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w) |

Compatible supporting updates were @isaacs/nonrecursive-glob-match 1.1.0→1.1.13 and the TypeScript-ESLint nested brace-expansion 5.1.0→5.1.6. Root minimatch 3.1.5 and the existing safe runtime sharp semver 7.8.6 were unchanged. These were development-tool findings, not a demonstrated production exploit. Clean manifest-only installation uses `--ignore-scripts`; lifecycle download behavior is not certified by that check. The application build and regression suite are validated separately against the updated workspace installation.

## Worker invocation and ownership

`workers/jobfray-ingress.mjs` invokes authenticated `/api/worker` once per minute. `scripts/production-worker.mjs` is an alternative HTTP caller, not another Prisma process. Existing database/provider/release gates, worker key and explicit financial mode remain required. Do not add a second scheduler: a duplicate tick is safe but wastes resources. No live scheduler change is necessary to use the new defaults after an authorized deployment.

`financial-worker:minute` has a fenced 15-minute global lease, renewed between slices. Concurrent invocations skip an owned tick; interrupted ticks become reclaimable. Existing per-operation, Checkout, financial-observation, refund and delivery leases remain authoritative. Provider mutations stay outside database transactions. Live financial categories are serial; notification delivery alone uses bounded concurrency.

Order: start live financial work first, then independently start notification delivery. Live categories rotate through Checkout recovery, payment events, authorized refunds, financial reconciliation and expired holds. Checkout, event, refund and live-reconciliation slices are one operation each, so five slow Checkouts cannot consume the entire live budget before another category gets a turn. An empty category is skipped for that tick. Historical census and read-only verification run after live work, with a reserved time allowance. Optional retention runs last, only with at least five seconds left and its existing activation gates. A slow or failed financial provider does not prevent the independent notification lane from making progress. Both lanes settle before the global lease is finished or failed.

## Defaults and configuration

Only decimal integers in the stated ranges are accepted. Invalid settings reject invocation before claiming work. These are optional settings, not required production environment additions.

| `JOBFRAY_WORKER_` suffix | Default | Allowed |
|---|---:|---:|
| BUDGET_MS | 45000 | 5000–50000 |
| NOTIFICATION_MS | 15000, reduced for shorter overall budget | 1000–50000, no greater than overall |
| HISTORY_MS | 5000, reduced for shorter overall budget | 0–10000, less than overall |
| CHECKOUT_LIMIT | 25 | 1–100 |
| EVENT_LIMIT | 25 | 1–100 |
| RECONCILE_LIMIT | 25 | 1–100 |
| REFUND_LIMIT | 15 | 1–100 |
| HOLD_LIMIT | 100 | 1–100 |
| NOTIFICATION_LIMIT | 100 | 1–1000 |
| NOTIFICATION_BATCH | 10 | 1–50 |
| NOTIFICATION_CONCURRENCY | 2 | 1–4 |
| HISTORY_SCAN | 100 | 1–500 |
| HISTORY_LIMIT | 20 | 0–100 |
| ALERT_SECONDS | 300 | 60–86400 |

Deadlines are cooperative: no new slice starts after its deadline; already-issued external operations are awaited rather than abandoned. Existing provider HTTP timeouts still apply, so one operation chain and final bookkeeping may exceed the nominal 45-second target. Do not treat this as a hard request-abort timer. During an outage, provider latency reduces useful throughput. The refund limit bounds selected unresolved rows, including rows still under backoff or lease; it is not a guarantee of 15 provider refund actions per tick. Its durable cursor advances past those rows, but a large unresolved-refund estate can still delay discovery and warrants monitoring and a separately measured due-operation/index review. Global lease duration bounds crash recovery; do not shorten it below worst-case in-flight completion without a separate fencing review.

The 15-minute **customer booking window** is unchanged. Provider session closure and uncertain-payment capacity protection from Assignment 1 remain unchanged. Never create a replacement payable Checkout for an uncertain original attempt. Original frozen parameters, provider identity, idempotency retention limits, refund authorization and audit evidence remain authoritative.

## Capacity estimates

At one successful tick per minute, the former financial worker attempted at most five notifications: 300/hour. The notification-only mode previously defaulted to 50/tick: 3,000/hour. Both now default to 100/tick: **6,000/hour**, assuming the provider, database and delivery budget permit. This is attempts, not guaranteed deliveries; push fanout, retries and provider rate limits reduce effective delivery throughput.

At that ceiling, 100/1,000/10,000 pending notifications take approximately 1/10/100 minutes, excluding failures and new arrivals. An existing backlog clears only if successful delivery rate exceeds arrival rate. Do not raise concurrency or limits to conceal provider 429s. Existing exponential retry backoff and retry ceilings still apply; cooperative budget yield does not consume a delivery retry.

The previous five historical event rows/minute required 20,000 minutes (13.89 days) to visit 100,000 rows. The new default census visits 100/minute, approximately **16.67 hours** for 100,000 rows. Actual authoritative historical verification is separate: up to 20 distinct due payments/minute, approximately **83.33 hours** for 100,000 distinct payments under ideal conditions. Do not report census completion as provider verification completion. The 24-hour revisit condition is an eligibility floor, not a daily-verification service guarantee.

The census atomically bulk-enqueues deduplicated `FINANCIAL_HISTORY` jobs and advances a primary-key cursor. Completed jobs may be revisited after 24 hours; pending/running/failed jobs are not reset by a new census. Verification reuses authoritative financial-observation leases and immutable payment evidence, does not issue payments/refunds and escalates after 20 attempts. Failed jobs can be retried through the existing evidence-required administrator action, with at most three manual generations. New live work never waits behind a historical page.

Historical jobs add one retained operation per observed payment. This deliberate evidence retention grows storage; monitor operation-table size and query plans. Before a very large historical estate is imported, measure census and provider quotas and explicitly size the verification budget. No new retention of financial evidence is authorized.

## Monitoring and incident response

The operational console's Worker health section uses administrator authorization and a cached summary stored on the global worker row. Each request reads a fixed record rather than counting every queue. Snapshots are updated on completed ticks; an interrupted/failed tick retains the last successful summary and timestamps. Alerts identify a silent worker, overdue scheduled work and operator-review failures. Default delay threshold is five minutes; tune only after observed ordinary latency.

Per queue, at most 101 candidates are read, reporting up to 100 with `capped` (`100+` means a lower bound). Summary fields include oldest scheduled time, retrying rows and stale leases in the sample. Outbox has no immutable creation timestamp: **oldest scheduled is not true notification age**, especially after backoff. Refund age uses creation time within the bounded ID sample; its oldest value is not a guaranteed global oldest refund. The same sampling caveat applies to stale/retry counts in capped queues. Financial recovery, failed refunds, media-delete backlog, historical cursor progress and retention completion are included. Failed historical/financial operations and failed delivery trigger review; no customer addresses, receipt tokens or provider bodies are returned. A media backlog can be expected while optional cleanup is disabled; review that activation state before treating it as an incident. Alert absence does not establish a healthy unobserved production system.

On WORKER_SILENT, inspect authenticated scheduler logs and release gates first. On overdue Checkout/refunds, inspect sanitized operation reasons and provider connectivity; preserve identities and frozen parameters. On delivery failures, correct provider configuration/quota before evidence-required retries. On failed historical verification, reconcile authoritative provider facts. Never mark a refund complete manually merely to remove an alert. Restore or restart workers using the existing service rather than clearing leases or operation records.

Summary selection uses existing operation kind/state/availableAt and outbox state/availableAt indexes. Refund state has no dedicated index; results are bounded but physical scanning can grow. Monitor its query plan and latency; a separately reviewed additive index may become justified. Monitoring refreshes do not repeat that scan. Full financial totals remain a separate explicit report, not a health poll.

## Database budget and pressure

Keep verified Prisma `connection_limit=1`, application role limit **2**, TLS identity verification, `pool_timeout=10`, `connect_timeout=10`, Serializable isolation, sorted transaction advisory locks and existing database acceptance gates. Runtime reuses its client; the scheduler itself consumes no persistent Prisma connection. Two web processes can overlap deployment. A third connected process is intentionally rejected. Administrative and maintenance connections need separately reviewed database-wide reserves and roles; production totals have not been inspected here.

Per Prisma client, one repository transaction is admitted at a time with at most 32 waiting and a five-second admission wait. Pressure returns sanitized recoverable 503 rather than an unbounded application queue. A permit is released in `finally`, including rollback/failure and before retry backoff. PostgreSQL transaction-local lock timeout is two seconds and statement timeout ten seconds. Serializable/deadlock/lock-timeout retries remain bounded by eight attempts and a 12-second retry-admission window; an active final transaction can extend total duration. Prisma transaction maxWait five seconds and timeout fifteen seconds remain unchanged. This is a pressure boundary, not extra database capacity. Direct bounded directory/summary queries still share the same one-connection engine pool.

Do not increase role/pool limits merely to pass a test. Do not add a persistent standalone worker process to the current two-slot role. Process shutdown closes native sockets; graceful web draining and interruption/recovery must also be verified against Render's actual stop deadline. A local killed-process connection-release test is not proof of production graceful drain.

## Practical scaling assumptions

Illustrative planning inputs, not observed customers: 20% of registered businesses active daily; each active business receives two bookings and two quotes daily; ten directory searches per active business/day; approximately three notification attempts per booking and two per quote, excluding verification, push fanout and retries. Thus notification demand is about ten per active business/day. Traffic is uneven; peak bursts and concurrency matter more than totals.

| Registered | Active/day | Bookings/day | Quotes/day | Searches/day | Notifications/day | Average notification attempts/min |
|---:|---:|---:|---:|---:|---:|---:|
| 100 | 20 | 40 | 40 | 200 | 200 | 0.14 |
| 1,000 | 200 | 400 | 400 | 2,000 | 2,000 | 1.39 |
| 10,000 | 2,000 | 4,000 | 4,000 | 20,000 | 20,000 | 13.89 |
| 100,000 | 20,000 | 40,000 | 40,000 | 200,000 | 200,000 | 138.89 |

Each booking adds Checkout/reconciliation/refund-conditional work and immutable evidence; each quote adds writes and deliveries. Historical verification and retries add workload independently. Registered counts are neither concurrent users nor active daily users. At the highest illustrative demand, default notification throughput is insufficient even on average, and 40,000 bookings/day exceeds the default 25-Checkout/minute ceiling (36,000/day) before bursts and retries; provider quota, larger reviewed budgets and likely capacity upgrades require planning before admitting that workload. Lower counts with severe bursts can also exceed the same server.

Suggested upgrade triggers: sustained overdue backlog above the configured alert threshold; p95 customer requests above two seconds or p99 above five seconds; recurring admission/pool 503s; lock waits above the two-second boundary; CPU or memory above 70–80% through sustained peak periods; database storage/IO approaching operational limits; provider 429s or quota exhaustion. These are initial monitoring targets, not service guarantees. Measure before tuning.

1. Retain the existing Render web service, PostgreSQL and minute scheduler while measured resources and latency fit. Track p50/p95/p99, error rates, CPU/RSS, connections, query plans, outbox/recovery age and provider quotas.
2. If CPU/RAM/IO is the measured bottleneck, consider vertical web/database sizing first. Review backup/restore time and storage growth. No account-count threshold alone justifies buying capacity. [Render scaling documentation](https://render.com/docs/scaling) distinguishes vertical sizing from billed additional instances; confirm current plan capabilities before proposing either.
3. Before horizontal web scaling or a separate persistent worker, approve a database-wide connection budget including old/new deployment overlap, maintenance reserve and worst-case worker processes. Extend connection acceptance and pressure tests; update the existing strict runtime acceptance through separate explicit review. Current two-slot defaults intentionally block this expansion.
4. Consider a pooler only after validating Prisma mode, TLS identity, Serializable transactions, transaction advisory locks, prepared statements and migration/admin connection separation. No pooler is installed or assumed compatible here. [Current Render documentation](https://render.com/docs/postgresql-connection-pooling) describes integrated transaction pooling at no additional cost for eligible paid databases; activation can restart/fail over the database. Eligibility and compatibility with this application are unverified. Its different connection endpoint also requires a separately reviewed acceptance profile; never bypass the existing identity/port/TLS gates. Additional workers require durable lease safety and provider-wide quotas, not merely more processes.

No live Render changes, recurring purchases, retention activation or indexing activation are part of this implementation. Exact future monthly costs depend on a separately approved resource selection and current Render/provider pricing.

## Repeatable local evidence

Run `node --import tsx scripts/worker-performance.ts` for bounded notification queues of 100, 1,000 and 10,000 plus 100/1,000-operation serial scheduler fixtures with simulated provider latency. It records observed work, duration, RSS and concurrency; financial scheduler measurements are explicitly not end-to-end Stripe/database throughput. MemoryRepository full-state cloning is unlike PostgreSQL and must not be extrapolated as database capacity.

`node scripts/database-connections-postgres.mjs` owns its disposable PostgreSQL cluster, proves old two-pool overlap failure, tests the approved two-process overlap with HTTP customer reads and worker calls, rollback, third-process rejection, native connection release, and a 100,000-record synthetic historical census page. It records HTTP percentiles, connection peaks and census timing. The historical scale fixture uses distinct synthetic payment identities attached to one valid booking: it measures indexed scan/bulk enqueue and a bounded mock-observation slice, not 100,000 provider observations or realistic business distribution. Controlled advisory-lock contention must recover through timeout/retry, and a concurrent competing booking must leave the confirmed allocation intact. `JF_CONNECTION_OUTPUT` may select another workspace-artifacts directory without touching existing acceptance evidence.

Never use these runners against an existing database. No local or mocked result establishes production capacity, provider quota or backup readiness. Retention safeguards, policy activation, public discovery controls and Assignment 1–4 acceptance remain independent release requirements.
