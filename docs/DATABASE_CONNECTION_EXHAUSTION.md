# Database connection exhaustion: findings, correction, and acceptance

Scope: database connection lifecycle only. No schema, migration, role-limit, infrastructure, financial gate, tenant data, appearance, or RF/RFL change.

## Verified findings and production evidence limits

The owner's production log establishes that PostgreSQL refused new sessions for `jobfray_app`. It does not establish which process held each slot. Direct production database/Render access is unavailable; current role/session statistics, instance counts, process counts, and the exact failed deploy interval have not been observed.

The repository has a concrete budget mismatch:

- `scripts/phase6b/initialize.ts` provisions and verifies `jobfray_app CONNECTION LIMIT 2`. `acceptDatabase()` also requires a role limit of two. This is the verified provisioned contract, not a fresh reading of production.
- Previously, `verifiedDatabaseURL()` forced `connection_limit=2` for every client, including web runtimes. One process could retain both sessions even while idle. Two overlapping web processes could demand four connections against a two-connection role.
- Render starts a new instance while the old one is serving traffic, then drains the old instance. This overlap is normal. [Render deployment lifecycle](https://render.com/docs/deploys).
- A real disposable PostgreSQL role limited to two reproduces the failure: an old-size pool occupies both slots, and a second client is refused with `too many connections`. Connection count, rather than CPU-based Prisma defaults, is pinned explicitly here.

The correction always narrows the effective Prisma pool to one. Previously approved input URLs containing `connection_limit=2` remain accepted and are normalized to one; explicitly configured one also works. Other connection overrides remain rejected. TLS verification, pinned restricted role/host/database, pool timeout (10 seconds), and connection timeout (10 seconds) remain unchanged. Database acceptance now reports the actual effective pool size rather than the obsolete constant two. No role/server limit is raised.

## Every client and process lifecycle

| Entry point | Lifecycle and connection consumption |
|---|---|
| `lib/core/runtime.ts` | One `PrismaClient` created inside the lazily initialized `globalThis.jobfrayRuntime` promise. Promise assignment occurs before callers can initialize another runtime. Production and development both use that global; it is not development-only. Routes, pages, and worker handlers in one JS process reuse it. No per-request disconnect. Correct singleton implementation left unchanged. |
| `lib/core/database-acceptance.ts` | Separate authenticated, explicitly enabled operator acceptance operation. One temporary client per invocation, bounded transaction, unconditional `finally` disconnect. This is not a normal customer request path. Each simultaneous invocation must be counted separately. Leave acceptance disabled during ordinary operation/deploy overlap. |
| `scripts/production-worker.mjs` | HTTP scheduler only; no Prisma import or database secret needed. It calls `/api/worker`, whose work reuses the web runtime pool. Cloudflare scheduled ingress behaves the same way. Additional HTTP invocations add query load, not pools. |
| `lib/core/financial-worker.ts`, `worker-transition.ts`, and payment/notification workers | Receive a repository; do not construct Prisma clients. Existing financial worker leases, transaction locks, and release gates remain. Provider calls/notification sends occur outside the short claim/result transactions examined. No unbounded transaction or missing transaction-finalization path identified in that audit. |
| Logo subprocess | No Prisma import. Environment whitelist excludes database credentials. Adds zero database connections. |
| Build | Runtime is lazy and customer DB pages are dynamic; this build does not issue application DB requests. Build validation ran without database credentials. An operator-added pre-deploy command that accesses PostgreSQL must be budgeted separately. |
| Test/acceptance scripts | Explicit clients in `tests/fee-migration-support.ts`, `scripts/flat-fee-postgres.mjs`, `service-catalog-postgres.mjs`, `worker-onboarding-postgres.mjs`, `phase4-postgres-support.ts`, `phase5-postgres-support.ts`, `phase6a-postgres-support.ts`, phase4/5/6a process/interruption workers, `phase4-directory-benchmark.ts`, and `phase5-query-plan.ts`. These are disposable/local validation clients, with teardown disconnects. They are not production entry points and must never be pointed at production. New connection acceptance clients are also fresh-loopback-fixture-only. |

`PrismaRepository.transaction()` uses Prisma-managed serializable interactive transactions, `maxWait=5s`, and `timeout=15s`. Success commits; thrown callbacks roll back. Serialization/deadlock retries occur after the transaction promise rejects, with bounded attempts/backoff. No shared-client disconnect was added. Idle pooled sessions are expected; idle-in-transaction sessions are different and require the read-only evidence below. [Prisma connection lifecycle](https://docs.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/connection-management).

The recent logo/address/pricing changes did not add a production Prisma constructor or alter the pool size. They may have increased request activity, and any deployment creates overlap, but attributing the actual production incident to a particular request or deploy without session timestamps would be speculation.

## Connection budget

Let `P` be the total simultaneously alive web JS processes across all instances, old/new deployments, and any process manager; `A` simultaneous operator-acceptance calls; and `E` other sessions using the application role. The old upper bound was `2P + 2A + E`; the corrected upper bound is `P + A + E`. HTTP schedulers and logo workers contribute zero additional pools.

| Topology | Old maximum | Corrected maximum | Compared with provisioned role limit 2 |
|---|---:|---:|---|
| One web process, acceptance off, no other app-role users | 2 | 1 | One slot free after correction |
| Old and new web processes during one-instance deployment | 4 | 2 | Fits exactly after both processes use correction |
| Two steady web processes plus two replacements | 8 | 4 | Does not fit; do not claim scaling support under this role budget |
| One web process plus one acceptance operation | 4 | 2 | Fits after correction; no spare slot |
| Old/new web processes plus one acceptance operation | 6 | 3 | Does not fit; keep operator acceptance off during overlap |

The actual production maximum cannot be stated without current Render instance/process counts and other role users. If observed production `rolconnlimit` differs from two, compare the formula with that observed value, the database limit, the server's usable slots, and other roles. Do not increase any limit or introduce a pooler without approval. An SQL diagnostic connected as `jobfray_app` itself consumes another role slot; use an existing authorized administrative identity instead.

Important first-rollout limitation: an old deployment already holding two sessions can still prevent a new one-connection deployment from connecting until the old process exits normally. This patch does not evict those sessions. Do not terminate sessions or change deploy behavior without authorization. If old sessions persist or belong to another service, collect the evidence below and request approval for the specific recovery action.

## Read-only production collection: Render and Windows

1. In Render, select the existing JobFray web service (never RF/RFL). Record deployed commit, instance count/scaling, and the configured start command. Check for a process manager or multiple Node workers. Do not copy environment variables or connection strings into reports.
2. In **Events/Deploys**, record exact UTC boot, traffic switch, old-process stop, failed deploy, restart, and scaling times around the error. In **Logs**, filter for `too many connections`, `PrismaClientInitializationError`, and `jobfray.discovery.failure`. Share only sanitized timestamps/error codes and instance identifiers, not raw URLs, SQL parameters, or user data.
3. Inventory other JobFray services, background workers, cron jobs, and pre-deploy commands that use the same role. Record only service name, process count, and whether it connects directly or calls HTTP. Verify `JOBFRAY_ACCEPTANCE_ENABLED` is off through its existing configuration; do not change gates as part of diagnostics.
4. In the database's **Info/Connect** area, use the existing authorized operator/admin identity through the private approved connection path. Never paste a URI/key into chat. If no such identity/access exists, report the blocker; do not create one or use the exhausted app role merely to inspect it.
5. Open `psql` from the authorized Render shell, or use the following Windows command with host/database/operator names obtained privately from Render. It prompts for the password without putting it in shell history. Keep the existing verified TLS/CA requirements. The connection metadata placeholders are not credentials.

   ```powershell
   $savedSslMode = $env:PGSSLMODE
   $savedSslRoot = $env:PGSSLROOTCERT
   try {
   $env:PGSSLMODE = 'verify-full'
   $env:PGSSLROOTCERT = (Resolve-Path '.\prisma\certs\isrg-root-x1.pem').Path
   & 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -X -W `
     -h '<approved database host>' -p 5432 -U '<existing operator role>' -d '<database>' `
     -v ON_ERROR_STOP=1 -f '.\scripts\database-connections-readonly.sql'
   } finally {
     $env:PGSSLMODE = $savedSslMode
     $env:PGSSLROOTCERT = $savedSslRoot
   }
   ```

   Run only within the already approved TLS connection environment; do not downgrade TLS or set `sslmode=disable`. In a Render shell where the repository is present, use the same SQL file through the existing approved `psql` connection. Do not print environment variables or embed passwords in commands.
6. The checked-in SQL performs only a short read-only transaction. It records role/database/server limits, counts by role/application/state, backend creation times, transaction ages, and wait events. It does not select SQL query text, client addresses, customer documents, or secrets. Operator access to other sessions may be restricted; report hidden fields rather than granting new privileges. [PostgreSQL role limits](https://www.postgresql.org/docs/16/view-pg-roles.html).
7. For a brief live monitor, run this SELECT in an interactive authorized operator `psql` session, then `\watch 1`. Stop with Ctrl+C. Do not leave an explicit transaction open while watching.

   ```sql
   SELECT clock_timestamp() AS at, state, count(*) AS sessions
   FROM pg_stat_activity WHERE usename='jobfray_app' GROUP BY state ORDER BY state;
   \watch 1
   ```

8. During that monitor, repeat ordinary discovery requests and load `https://bobsburgers.jobfray.com` read-only. Record UTC times, HTTP status, and whether normal content loads. Do not edit Bob's Burgers or create quotes/payments. Observe the existing scheduled worker cycle. Repeat across an authorized deployment, comparing session counts and backend creation times with old/new instances. No session termination SQL is authorized.

## Acceptance and final scope audit

The isolated real-PostgreSQL acceptance passed with a role limit of two: old exhaustion reproduced; two production-build web processes each used an effective pool of one; 60 concurrent/repeated discovery responses, 60 published website responses, and 20 authenticated read-only scheduled-worker responses succeeded. Twenty notification-worker executions with synthetic notification transport also passed against the same constrained role alongside queries in a separate phase. A thrown transaction rolled back and the one-connection pool remained usable. Highest sampled role-session count was two; no idle-in-transaction sessions remained after batches; all application sessions disappeared after test process shutdown. No production account or record was used.

Regression results: 592 existing application tests passed; six focused deployment/singleton tests passed, including a new test proving that 40 concurrent production runtime callers share one client/promise and the effective pool is one. TypeScript, strict ESLint, Prisma validation (nonconnecting placeholder URL), production build, PWA regressions, HTTP acceptance, and application smoke results accompany the commit report. Prisma's initial validation invocation lacked `DATABASE_URL`; it was rerun with a loopback placeholder, without connecting. One extended test harness attempt correctly failed startup validation when synthetic production-provider flags conflicted with sandbox mode; no application gate was changed. Notification-worker behavior was instead tested directly with explicit synthetic transport/configuration.

The full Git diff and new-file inventory were mapped to the connection correction, constrained acceptance, or read-only diagnostics. Only one application module changed; the existing singleton, transaction behavior, worker financial gates, routing, customer interfaces, schema, migrations, role limits, and dependencies remain unchanged. No production SQL executed, sessions terminated, account modified, or RF/RFL file touched. No unrelated correction is included.

Exact changed-file inventory:

- `lib/core/database-acceptance.ts`: enforce one effective connection; report effective pool correctly.
- `tests/deployment-controls.test.ts`: compatibility and safety contracts for old/new URL values.
- `tests/database-runtime.test.ts`: concurrent production singleton/client reuse regression.
- `scripts/database-connections-postgres.mjs`: owned fresh PostgreSQL cluster, historical migration checksums, hard role limit, and cleanup.
- `scripts/database-connections-acceptance.ts`: old-budget reproduction, rollback/worker/HTTP concurrency, and session counts.
- `scripts/database-connections-server.ts`: isolated production-build test preload using real disposable PostgreSQL and synthetic providers.
- `scripts/database-connections-readonly.sql`: production operator diagnostics only.
- `docs/DATABASE_CONNECTION_EXHAUSTION.md`: findings, budget, precise collection instructions, limitations, and scope audit.

No authorized Render deployment access is available. The commit must be deployed through the existing authorized process with Auto-Deploy restrictions preserved. Local PostgreSQL/production-build acceptance does not establish production recovery. Required production evidence remains the live role limit, session/process inventory, and post-deploy discovery/site/worker behavior. If the existing deployment has both role slots occupied, do not terminate sessions or assume the first rollout is immediately recovered.
