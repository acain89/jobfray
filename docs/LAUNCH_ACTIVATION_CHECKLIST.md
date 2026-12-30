# JobFray owner launch checklist

This is a procedure, not deployment authorization. None of its production commands were executed during local certification. Local results do not verify live credentials, database state, provider permissions, DNS, backup restoration or actual customers. Keep retention and indexing in their existing state until their separate approvals.

## A. Before commit — local reads and isolated tests

1. Review `RELEASE_FILE_INVENTORY.md` against `git status --short`. Preserve `powershell_script.txt` locally and exclude it from the commit. Include all required new source, tests, policy archive, scripts and documentation, including the replacement `app/robots.txt/route.ts` and deletion of `app/robots.ts`.
2. Exclude actual `.env` files, credentials, private keys, `node_modules`, `.next`, generated Prisma/type output, screenshots, test output and temporary databases. `.env.example` is a reviewed template; the pinned ISRG public certificate is not a private key.
3. Review the final diff for unrelated changes and credentials. Do not stage an entire workspace blindly.
4. Rerun local checks after any additional source changes. Run build and TypeScript sequentially, with test servers stopped before building.

```powershell
Set-Location C:\jobfray
git status --short
git diff --check
npm.cmd audit --registry=https://registry.npmjs.org
npm.cmd audit --omit=dev --registry=https://registry.npmjs.org
npm.cmd ls --all
node --import tsx --test --test-concurrency=4 tests/*.test.ts
node --test tests/pwa-installation.test.mjs
# Use the guarded build configuration in README.md: production operations off,
# synthetic loopback DATABASE_URL, and no copied production environment.
node --import ./scripts/verification-network-guard.mjs node_modules/next/dist/bin/next build --webpack
node node_modules/typescript/bin/tsc --noEmit --incremental false
npm.cmd run lint
npm.cmd run schema:validate
```

Use the disposable PostgreSQL runners for database acceptance, never an existing database URL. Run the repaired browser suites repeatedly with independent fixtures. The release-copy acceptance harness tests normal npm lifecycle installation and an independent build; it does not deploy.

## B. Before deployment — protected read-only production evidence

1. Verify the actual Render service, repository, branch, live commit and deployment ownership. Confirm no intervening changes would be overwritten. Record auto-deploy settings before any future push.
2. Record a verified database backup, its retention, restore owner, recovery-point and recovery-time objectives. Perform a restoration rehearsal into a separately authorized isolated environment. Include required external media and permanent receipt/key revocations in recovery planning. A backup listing alone is not a restore test.
3. Obtain the migration ledger, PostgreSQL version, catalog and grants through the existing approved TLS/read-only credential channel. Do not put credentials in shell commands or output. The example service name below must refer to an already configured, protected read-only PostgreSQL service.

**Read-only production SQL; owner-run only, not executed locally:**

```powershell
$psql = 'C:\Program Files\PostgreSQL\17\bin\psql.exe'
& $psql 'service=jobfray_launch_readonly' -X -v ON_ERROR_STOP=1 -f scripts/phase6b/read-migration-identities.sql
& $psql 'service=jobfray_launch_readonly' -X -v ON_ERROR_STOP=1 -f scripts/database-connections-readonly.sql
# Save catalog-only output in the owner's protected evidence directory.
$catalogSql = Get-Content -LiteralPath scripts/phase6b/catalog.sql -Raw
@('BEGIN READ ONLY;',"SET LOCAL statement_timeout='10s';",$catalogSql,'ROLLBACK;') -join "`n" |
  & $psql 'service=jobfray_launch_readonly' -X -qAt -v ON_ERROR_STOP=1 |
  Out-File -LiteralPath $approvedCatalogEvidencePath -Encoding utf8
```

Expect exactly the reviewed identities for all required migrations, including only the six specifically approved LF/CRLF aliases. Compare the exported catalog to `scripts/phase6b/baseline.json` through `canonicalCatalog` in `migration-integrity.mjs`, as described in `MIGRATION_INTEGRITY.md`. Missing suffixes require a separately reviewed migration/deployment plan. Unknown, duplicate, incomplete or changed identities stop deployment. Do not edit an existing ledger, rewrite SQL, regenerate baseline evidence, run `db push`, reset a database, or use `migrate resolve` to conceal drift.

4. Verify database identity, strict TLS/CA verification, current schema/grants, effective pool one, application-role limit two, total server reserves and all existing application connections. Two slots cover one web instance plus deployment overlap; scheduled HTTP calls add no independent Prisma pool. Do not add another persistent process or increase limits as a workaround.
5. Inventory unresolved Checkout creation, payable sessions, financial events, refunds and operator-review work through the authorized operational console/read-only channel. Retain original account/environment identities, signing versions, frozen parameters and idempotency keys. Do not rotate them out while pending operations need them.
6. Record a rollback artifact that understands every consent version already written and all current schema/operation states. An older binary that recognizes only pre-December-27 consent is not a safe rollback once new consent exists.

## C. Consent-safe release sequence

**Production state changes below require separate owner authorization.**

1. Review the December 27 cancellation cutoff and archived policy with the owner/legal adviser, including treatment of actual historical appointments. The December 21 archive does not state an unlimited automatic post-start cancellation right; do not invent contractual interpretations or rewrite recorded evidence. Existing fees/refund eligibility remain recorded, and support/no-show remedies remain available.
2. Pause new Checkout writing using `JOBFRAY_CHECKOUT_ENABLED=0` through an authorized configuration deployment. Keep authenticated financial recovery, webhook receipt and necessary provider access working. Disabling new Checkout must not disable refunds/reconciliation.
3. Drain old in-flight requests/workers and verify old instances are gone. Deploy the reviewed reader-compatible release with Checkout still off. Confirm it recognizes all entries in `BOOKING_POLICY_RELEASES`, including v4 consent and older frozen operations.
4. Check pending-operation recovery, archived policy URLs, current consent rendering and confirmation links. Recorded receipt navigation now follows original acceptance evidence; pre-consent records link explicitly to current policy without claiming it was accepted.
5. Keep a rollback build containing the same compatible reader set. Re-enable Checkout only after all active readers are compatible and the policy release is approved. Retain old confirmation keys while applicable receipts/operations need them.
6. For a future consent release, first deploy readers with the new release appended while leaving the writer on the prior version. After all readers/rollback artifacts are compatible, deploy the new writer and archive. Never replace an archive or reuse an existing version identifier for different wording.

## D. Existing Render and scheduler configuration

Use the existing services; do not provision the placeholder resources in `docs/render.example.yaml` merely to adopt this release.

In Render Dashboard, select the verified existing web service:

* **Settings:** confirm repository/branch/root; Node 22.x; build `npm ci --include=dev --ignore-scripts && npm run db:generate && npm run build`; start `npm run start`; health `/api/health`. Explicitly include build tooling: npm otherwise omits development dependencies when `NODE_ENV=production`. Inspect Auto-Deploy and preserve the owner's approved mode. Do not add a database-mutating pre-deploy command.
* **Environment:** review environment groups as well as service values. The save menu distinguishes Save only (next deployment), Save and deploy (existing build), and Save, rebuild, and deploy. Use a rebuild for build-time/public settings; do not assume a runtime-only change updates generated headers or browser bundles.
* **Deploys:** select only the separately approved commit/artifact, observe build/health/instance drain and keep the reader-compatible rollback artifact. Do not infer financial readiness from `/api/health` alone.

Required existing configuration categories and exact names:

| Category | Names / initial review |
|---|---|
| Origin and environment | `JOBFRAY_PUBLIC_ORIGIN=https://jobfray.com`, `JOBFRAY_BASE_HOST=jobfray.com`, `JOBFRAY_PROVIDER_ENV=production`; sandbox/local-test flags off |
| Persistence | `DATABASE_URL`, `JOBFRAY_DATABASE_ENABLED`, `JOBFRAY_RELEASE_DB_VERIFIED`; only set release gates to 1 after actual acceptance |
| Receipts | `JOBFRAY_CONFIRMATION_KEY`, `JOBFRAY_CONFIRMATION_KEY_VERSION`, `JOBFRAY_CONFIRMATION_PREVIOUS_KEYS`; preserve required prior versions, never print values |
| Provider release | `JOBFRAY_PRODUCTION_PROVIDERS`, `JOBFRAY_PROVIDER_OPERATIONS_ENABLED`, `JOBFRAY_RELEASE_PROVIDERS_VERIFIED` |
| Stripe | `STRIPE_SECRET_KEY`, `STRIPE_ACCOUNT_ID`, `STRIPE_WEBHOOK_SECRETS`, `STRIPE_INTEGRATION_IDENTIFIER`; live identity, permissions and frozen-operation compatibility must match |
| Email | `RESEND_API_KEY`, `JOBFRAY_EMAIL_FROM`; verified sender/domain and quota |
| Images and geography | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `GEOCODIO_API_KEY` |
| Submission defense | `JOBFRAY_CUSTOMER_ID_KEY`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`; real production Turnstile, correct hosts/actions |
| Trusted ingress/admin | `JOBFRAY_EDGE_SECRET`, `JOBFRAY_WORKER_KEY`, `JOBFRAY_ADMIN_EMAILS`; verified allowlist, least privilege, no public keys in browser bundles |
| Customer writing | `JOBFRAY_CHECKOUT_ENABLED`, `JOBFRAY_FREE_QUOTES_ENABLED`; separate approval after readiness |
| Financial recovery | `JOBFRAY_WORKER_MODE=financial`, `JOBFRAY_REFUND_PROCESSING_ENABLED=1` only with required release/provider gates |
| Optional push | All of `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`; matching build-time `NEXT_PUBLIC_VAPID_PUBLIC_KEY` |
| Optional retention/indexing | Keep existing disabled configuration; activation is separate below |

There are no newly required variables from Assignment 5. Optional `JOBFRAY_WORKER_` settings: `BUDGET_MS=45000`, `NOTIFICATION_MS=15000`, `HISTORY_MS=5000`, `CHECKOUT_LIMIT=25`, `EVENT_LIMIT=25`, `RECONCILE_LIMIT=25`, `REFUND_LIMIT=15`, `HOLD_LIMIT=100`, `NOTIFICATION_LIMIT=100`, `NOTIFICATION_BATCH=10`, `NOTIFICATION_CONCURRENCY=2`, `HISTORY_SCAN=100`, `HISTORY_LIMIT=20`, `ALERT_SECONDS=300`. Omitting them uses those validated defaults. See `INFRASTRUCTURE_OPERATIONS.md` for ranges; do not set blank or arbitrary high values.

Verify **one** existing scheduler invokes authenticated `/api/worker` every minute (`* * * * *`). The Cloudflare ingress uses `SCHEDULER_ENABLED=1`, `SCHEDULER_MODE=financial`, matching worker/edge secrets and reviewed routing/webhook settings. Review `workers/jobfray-ingress.mjs` and existing Cloudflare configuration; do not create an extra Render cron if this scheduler already owns invocation. An existing Render HTTP scheduler is an alternative, not an additional persistent Prisma worker. The alternate client has a ten-minute request abort; the app's 45-second target is cooperative, not a hard upper bound. Verify actual edge/proxy/request/stop timeouts against worst-case provider chains. Overlapping invocations must skip an owned lease and stale work must recover after interruption.

Render instructions are based on current official [environment](https://render.com/docs/configure-environment-variables) and [deploy](https://render.com/docs/deploys) documentation. Actual live settings were not inspected. Cloudflare [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) run in UTC and changes can take time to propagate; verify actual scheduled executions rather than assuming activation succeeded.

## E. External integration acceptance — owner-run after authorization

* Stripe: verify correct account/live environment, Checkout create/read/expire, PaymentIntent/Charge/Refund and financial-read permissions; no Connect/service payments; exact $3 booking fee. In Workbench choose the existing account's **snapshot** event payload and the adapter's pinned API version, currently `2026-11-18.endive` (`STRIPE_API_VERSION` in `lib/integrations/stripe.ts`); do not assume a thin destination or the account's default version is compatible. Verify signed webhook destination `/api/stripe/webhook`, unmodified body, signing-secret rotation and subscribed supported events from `FINANCIAL_EVENTS`. Validate redelivery, delayed payment and refund reconciliation through the authorized production acceptance procedure. Local mocks do not prove live permissions or money movement.
* Resend: verified sender/domain, delivery and suppression behavior, quota/rate limits and durable retry monitoring. Do not confuse queued with delivered.
* Cloudinary: account ownership, canonical `jobfray/<business>/<media>` scope, signed backend reads, upload/read/deletion permissions and timeout/retry behavior. No live deletion is part of local certification.
* Turnstile: real site/secret pair, platform and business-host eligibility, action/hostname verification, no test bypass in production.
* Geocoding: production API entitlement/quota, required address accuracy, ZIP/service-area matching and user-facing failure handling.
* Push: complete matching VAPID configuration, permission denial, session-bound subscription/revocation and correct dashboard destination. No real push was sent locally.
* DNS/TLS: apex and wildcard business hosts, edge routing, permanent slug ownership, origin authorization and wildcard certificate coverage. Check reserved/unknown/unpublished/deleted hosts and policy links reaching the platform.

## F. After deployment — observation first

Read-only HTTP checks (no provider action, no search-engine submission):

```powershell
$origin = 'https://jobfray.com'
Invoke-WebRequest "$origin/api/health" -UseBasicParsing
Invoke-WebRequest "$origin/robots.txt" -UseBasicParsing
Invoke-WebRequest "$origin/terms#privacy" -UseBasicParsing
```

Then use the authorized administrator console to verify current commit, last successful minute tick, financial mode, backlogs, oldest scheduled work, retries/stale leases, refund failures and historical progress. Confirm recovery still runs with new Checkout paused. Verify dashboard loading/retry, known published website, legitimate ZIP search and disabled-indexing responses. Carry out any actual worker registration, notifications, booking/payment/refund or account-closure acceptance only under separate owner authorization with explicit handling of real messages and funds; these were not done locally.

Pause new Checkout and investigate if financial invariants fail, overdue protected holds accumulate, required refunds are unresolved, provider identity mismatches occur or customer data becomes public. Preserve webhook/recovery processing when safe rather than blindly disabling all provider operations. Record scrubbed references and authoritative provider facts. Roll back only to a consent/schema-compatible build; code rollback does not undo charges, refunds, revocations or retired subdomains. Never restore an old database over newer financial evidence as an automatic rollback.

The refund cursor inspects 15 unresolved rows/tick by default, including leased/backoff rows. A 1,000-row estate can take approximately 67 ticks for one pass before provider latency. This is a measured scaling/incident concern, not proof of financial loss or permission failure. Investigate any five-minute delay alert; a backlog above roughly 75 inspected rows already exceeds five ideal ticks. Freeze new growth and review due selection/indexing/quotas before accepting an outage-sized estate. Do not increase the two-connection role limit to conceal the backlog.

## G. Separate optional activations

### Retention

Review `RETENTION_OPERATIONS.md` and the outstanding-decision table in final certification. Set `JOBFRAY_RETENTION_MODE=preview` only after owner review; it must not mutate candidate records or call deletion providers. Review scoped counts/protection reasons and backup implications. After separate approval, `JOBFRAY_RETENTION_MODE=execute` with `JOBFRAY_RETENTION_POLICY=operational-v2-quote-attachments-30d` activates only the implemented eligible scope. The existing financial worker invokes it last: hourly selection of ten per category, at most two provider deletion jobs per tick and its own leases/retries. Disable promptly by returning mode to `disabled`. The v2 scope includes only the approved 30-day expired/declined quote attachment policy; quote history, abuse erasure and failed-body erasure remain excluded. Review [OPERATIONAL_MONITORING_AND_RETENTION.md](OPERATIONAL_MONITORING_AND_RETENTION.md) before activation.

### Public indexing

Keep `JOBFRAY_PUBLIC_INDEXING_ENABLED` unchanged until explicit owner approval. Activation requires `NODE_ENV=production`, `JOBFRAY_PROVIDER_ENV=production`, both database/provider release verification flags 1, sandbox off, canonical origin/base host above, and a coordinated rebuild plus runtime deployment with the same indexing setting. Review `next.config.ts` headers as well as runtime metadata; a runtime-only toggle is insufficient.

With indexing disabled, platform and business robots must disallow all and sitemap requests must return 404 without URLs. With approved indexing enabled, platform `/sitemap.xml` must contain only the five configured canonical marketing/policy URLs; each eligible business host's sitemap contains only its own `/`. Draft/unpublished/suspended/deleted/retired/unknown hosts are excluded. Robots references must be host-specific. No `/sites/<slug>` fallback, private/token-bearing URL or customer data belongs in a sitemap. Check private-page `noindex`, canonical HTTPS, policy navigation, wildcard DNS/TLS and actual publication changes after deployment. Robots is not authorization.

Search Console ownership verification and sitemap submission are separate owner actions; a root sitemap must not be used to assume arbitrary cross-host authority. Host-specific verification/submission should follow current search-engine guidance. No submission or indexing activation was performed locally, and sitemap success does not certify indexing or ranking.

### Infrastructure

No new recurring infrastructure is required by these local corrections. Additional service/provider usage charges remain possible. Review measured CPU/RSS, p95/p99, provider quotas, backlog age, storage and connection pressure before vertical/horizontal changes. More persistent processes require a reviewed database-wide connection and deployment-overlap budget. Pooling requires Prisma/TLS/transaction/advisory-lock acceptance, not merely enabling a dashboard option.
