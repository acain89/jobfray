# JobFray

JobFray is a service-only marketplace and free professional website builder for independent workers and small businesses. Worker accounts, websites, searches, quote requests and quote responses are free. Customers pay a flat **$3 booking fee**; service payments are arranged directly between the parties. There are no subscriptions, commissions, Stripe Connect accounts, required customer accounts, mandatory customer phone verification or in-app rescheduling.

Every eligible published business automatically participates in the local directory; historical opt-out flags no longer exclude it. Suspended internal fixtures remain excluded through status, with no name or ID exceptions. See [mandatory directory rollout and policy sequencing](docs/DIRECTORY_PARTICIPATION.md).

Published websites have permanent business subdomains and saved edits update them automatically. Scheduling uses business-wide hours, shared simultaneous appointment capacity, individual total service duration (including preparation and cleanup), configurable start intervals, minimum notice, exceptions and a **14-day service booking window**. Retail, rentals, reservations and employee calendars are outside the current product. Historical models and tests may preserve earlier records.

## Runtime and installation

Use Node.js **22.x** and npm. The pinned stack is Next.js 16.4.6, React/React DOM 19.2.4, TypeScript 5.9.3 and Prisma/client 5.22.0, with ESLint 9 and the matching Next configuration. The lockfile determines exact transitive versions. Read AGENTS.md and the installed Next documentation before changing code.

PowerShell:

```powershell
Set-Location C:\jobfray
node --version
npm.cmd ci --ignore-scripts
npm.cmd run db:generate
```

`ci` installs the reviewed lockfile without updating dependencies. Lifecycle scripts are deliberately disabled. Prisma generation writes generated local code, not database contents; a fresh machine may need compatible engine downloads. Do not substitute `db push`, `migrate reset` or production migration commands for generation. Never copy live credentials into test fixtures.

## Local development

Use synthetic data and process-local settings. No existing environment file needs editing:

```powershell
$env:JOBFRAY_SANDBOX='1'
$env:JOBFRAY_PUBLIC_ORIGIN='http://127.0.0.1:3211'
$env:NEXT_TELEMETRY_DISABLED='1'
npm.cmd run dev -- --hostname 127.0.0.1 --port 3211
```

Register synthetic workers at `/register`, use `/sandbox/inbox` for mock emails, then sign in and complete onboarding. Sandbox routes are not production features. Never enable sandbox against public origins or an application database. Isolated smoke runners create their own protected local fixture storage.

## Configuration categories

Configuration covers canonical platform origin; signing, rotation and receipt capabilities; database/TLS identity and release acceptance; provider credentials and sandbox/live separation; Stripe webhook verification; Resend; Turnstile; geocoding; Cloudinary; push delivery; administrator allowlisting; authenticated worker invocation; and trusted ingress. Consult `lib/core/configuration.ts`, `lib/integrations/configuration.ts` and the runbooks for exact gates. Secrets belong in managed deployment configuration, never source, documentation or logs.

Database, provider and Checkout release gates are independent. Missing production credentials are not proof of broken functionality. Retention and indexing are independently controlled and remain disabled unless explicitly activated. These instructions do not authorize activation.

## Safe verification

Inspect unfamiliar scripts before running them. Node tests use fixtures and mocked providers. PostgreSQL acceptance runners create and remove nonce-verified, loopback-only disposable clusters and never accept an existing database URL. Windows runners expect PostgreSQL 17 at `C:\Program Files\PostgreSQL\17\bin`. Native Prisma connections rely on fixture identity, restrictive grants and loopback authentication, rather than JavaScript interception alone.

```powershell
npm.cmd test
npm.cmd run lint
# Synthetic placeholder, validation only:
$env:DATABASE_URL='postgresql://verification:verification@127.0.0.1:9/verification'
npm.cmd run schema:validate
node scripts/worker-onboarding-postgres.mjs --historical-ledger
node scripts/worker-onboarding-postgres.mjs --payments
node scripts/worker-onboarding-postgres.mjs --retention
node scripts/worker-onboarding-postgres.mjs --lifecycle
node scripts/worker-onboarding-postgres.mjs --appointments
node scripts/database-connections-postgres.mjs
```

Stop Next test servers before building. Build and TypeScript checking must run sequentially to avoid generated `.next/types` races. Use an isolated verification shell with production gates disabled:

```powershell
$env:JOBFRAY_SANDBOX='0'
$env:JOBFRAY_DATABASE_ENABLED='0'
$env:JOBFRAY_PRODUCTION_PROVIDERS='0'
$env:JOBFRAY_PROVIDER_OPERATIONS_ENABLED='0'
$env:JOBFRAY_CHECKOUT_ENABLED='0'
$env:JOBFRAY_PUBLIC_INDEXING_ENABLED='0'
$env:JOBFRAY_RETENTION_MODE='disabled'
$env:NEXT_TELEMETRY_DISABLED='1'
node --import ./scripts/verification-network-guard.mjs node_modules/next/dist/bin/next build --webpack
npm.cmd run typecheck
npm.cmd run test:http
npm.cmd run test:application
```

These are verification settings, not a suggested production environment. `scripts/dependency-install-acceptance.mjs` verifies disposable manifest-only `npm ci --ignore-scripts`, tool startup, dependency tree and cleanup without copying environment files. `scripts/worker-performance.ts` measures synthetic bounded processing; it does not establish production capacity. Browser acceptance limitations remain tracked separately.

## Database and migrations

[Migration integrity](docs/MIGRATION_INTEGRITY.md) explains deterministic line endings, narrowly approved historical LF/CRLF identities, all 15 migrations, catalog acceptance and read-only verification of existing ledgers. Never edit applied SQL, replace approved checksums or update `_prisma_migrations` to make verification pass. Disposable acceptance verifies migration ordering, schema constraints and grants.

Runtime caches one Prisma client per web process. Verified configuration enforces **one connection per process**, with the application role limited to **two** for deployment overlap. Scheduler HTTP calls reuse the web process instead of opening another persistent pool. Serializable transactions and ordered transaction advisory locks protect appointment and financial integrity. Bounded transaction admission returns a recoverable 503 under excessive pressure. See [connection architecture](docs/DATABASE_CONNECTION_EXHAUSTION.md) and [infrastructure operations](docs/INFRASTRUCTURE_OPERATIONS.md).

## Payments, workers and retention

The customer booking window remains **15 minutes**. Frozen Checkout parameters, original Stripe idempotency identities, fenced leases and explicit provider-session closure support interrupted recovery. Capacity remains protected while Checkout is payable or payment is uncertain. Confirmation requires authoritative payment and valid capacity. An unsafe successful payment enters durable refund recovery. Late webhook delivery alone does not invalidate a legitimate payment. Refund creation, polling, authorization and escalation preserve history. See [payment recovery](docs/PAYMENT_RECOVERY.md).

The authenticated minute worker prioritizes live Checkout/payment/refund recovery and holds. Notifications have an independent bounded delivery budget; historical financial verification uses a durable cursor and due-job queue. Email and push retain durable outbox, provider idempotency, backoff and failure review. Cached operator health reports bounded backlogs, stale leases, last success and historical progress without customer contact details or provider bodies. [Infrastructure operations](docs/INFRASTRUCTURE_OPERATIONS.md) lists exact limits and incident procedures.

Retention remains optional and disabled by default. [Retention operations](docs/RETENTION_OPERATIONS.md) and the [approval matrix](docs/RETENTION_APPROVAL_MATRIX.md) govern preview, explicit activation, media reference revalidation, provider retries and protected records. Financial evidence, receipt revocations, retired subdomains, active allocations, unresolved payments/refunds and protected attachments are not ordinary cleanup targets. Account deletion revokes access and retires websites while retaining applicable obligations.

## Public websites and indexing

Published sites use permanent managed subdomains. Draft, unpublished, suspended, deleted and retired businesses must not leak through public routes. Environment-aware policy links lead to platform `/terms` and `/terms#privacy`; `/privacy` provides compatibility. Archived policy and recorded consent versions remain intact.

Platform and business-host sitemaps are separate. Private routes, query combinations, tokens, receipts, quotes and payment URLs are excluded. Canonicals, robots and sitemaps preserve the existing indexing switch and publication/privacy rules. Sitemap support does not activate indexing, submit a site or establish ranking. Consult the current public-discovery implementation and Assignment 4 documentation before separately approved activation.

## Production prerequisites

[Render operations](docs/RENDER.md) describes release boundaries. No additional paid service is required by the current local corrections. Independently verify Render service identity and live settings, database role/TLS acceptance, ledger/catalog, backups and restoration, provider test/live identity, webhook delivery, wildcard DNS/TLS, trusted ingress and authenticated minute execution before release. Do not run existing-database migrations as routine README setup.

Backups must cover PostgreSQL and required external media. Record restore ownership and recovery-point/recovery-time objectives; test restoration in isolation. Code rollback does not reverse external payments: preserve operation identities and reconcile provider facts before reopening Checkout after an incident. Local acceptance cannot replace production backup and restore verification.

Phase-numbered documentation and artifacts remain historical evidence. Their older phone-code, rental, reservation, Connect or checkout-review descriptions do not override this service-only application or its current business model.

For the final owner-run release procedure, use the [launch activation checklist](docs/LAUNCH_ACTIVATION_CHECKLIST.md), [cumulative release inventory](docs/RELEASE_FILE_INVENTORY.md), and [remaining certification decisions](docs/FINAL_CERTIFICATION_DECISIONS.md). These documents do not authorize a deployment or production activation.

## Post-deployment interface and location refinements

See [the refinement runbook](docs/POST_DEPLOYMENT_REFINEMENTS.md) for account recovery, actual private-location travel eligibility, ZIP-only discovery limits, permanent addresses, scheduling presentation and controlled release verification.

Account closure and historical refund safeguards: see [the Assignment 28 runbook](docs/ACCOUNT_DELETION_REFUND_PROTECTION.md) before deploying or selecting a rollback checkpoint.

## Email reuse and administrator recovery

See [safe email reuse and administrator recovery](docs/EMAIL_REUSE_AND_ADMINISTRATOR_RECOVERY.md) before deployment. Private `JOBFRAY_ADMIN_ACCOUNT_IDS` pins are now required for interactive administrator access in addition to verified email eligibility. `JOBFRAY_EMAIL_REUSE_ENABLED` defaults to 0; enable 1 only after all old instances have drained. Deleted identities remain historical records; registration creates a fresh identity requiring new email verification, never restores ownership. Recovery does not require publishing a business. Older releases are not safe rollback targets after verified retirement writes.

## Administrator dashboard

Open `/admin` for the dedicated administrator login and platform Overview. Existing verified-email and explicit account-ID grants are required; no business publication is required for an administrator. See [administrator dashboard, metric definitions and deployment guidance](docs/ADMINISTRATOR_DASHBOARD.md). Reports use recorded financial evidence, expose incomplete expenses/refund timing honestly and perform no provider operations on refresh.

Operational monitoring and approved attachment retention: [runbook](docs/OPERATIONAL_MONITORING_AND_RETENTION.md). Production retention stays in preview until separately authorized; monitoring credentials are optional and server-only.
