# Render deployment and operations

Current operational guide. Earlier foundation-only descriptions are superseded by the implemented service marketplace, durable payments, notifications, retention safeguards and host-specific public discovery. Local acceptance does not verify actual live service settings, credentials, DNS, backups or provider access.

## Existing-service release prerequisites

Use the existing approved JobFray Node web service, PostgreSQL and authenticated minute scheduler. Do not change live settings merely to match this guide. Verify service/repository/branch identity, current deployment, environment groups, auto-deploy status and rollback ownership before a separately authorized release.

| Setting | Current application requirement |
|---|---|
| Runtime | Node 22.x |
| Install/build | Reviewed `npm ci --include=dev --ignore-scripts`, `npm run db:generate`, then `npm run build`; build tooling must be present even when `NODE_ENV=production` |
| Start | `npm run start` / normal Next start |
| Liveness | `/api/health`; not proof of database/provider readiness |
| Database | Existing verified PostgreSQL identity, TLS CA and restricted application role |
| Connections | One Prisma connection per web process, role limit two; verify deployment overlap |
| Worker | Existing authenticated HTTP minute invocation, financial mode and release gates |
| Pre-deploy | No automatic database mutation implied; review migration acceptance and any new migration separately |
| Persistent storage | Do not rely on local sandbox files for production data; PostgreSQL and approved media provider are authoritative |

Prisma client generation is required by the implemented database adapter. Database initialization commands are not routine deployment commands. Read [migration integrity](MIGRATION_INTEGRITY.md), verify existing ledger/catalog read-only, review grants and take verified backups before any separately authorized existing-database work. Never repair a ledger by replacing hashes.

## Configuration review

Review canonical public origin, signing/rotation/receipt capabilities, database URL and TLS identity, release acceptance gates, Stripe account/mode/API version and webhook secret, Resend sender, Turnstile, Cloudinary, geocoding, push keys, trusted ingress/edge secret, worker key, administrator allowlist and service-specific callback origins. Do not print secrets. Ensure sandbox/local test switches are off in public environments. Never mix production and test provider identities.

No new required environment variable or paid service is introduced by Assignment 5. Existing financial mode uses safe bounded defaults after an authorized deployment. Optional `JOBFRAY_WORKER_*` limits and their validation are listed in [infrastructure operations](INFRASTRUCTURE_OPERATIONS.md); do not add arbitrary high values. Keep one scheduler source. HTTP invocation reuses the web Prisma pool and does not warrant a separate persistent database connection.

## Worker operations

The financial worker serializes Checkout recovery, payment events, refunds, financial reconciliation and hold cleanup. Notifications have an independent delivery budget; historical verification has a separate durable cursor/queue. Provider calls stay outside database transactions; processing leases and fenced writes remain required. The default target is 45 seconds, notifications 100 attempts/tick with concurrency two, historical census 100 rows/tick and historical observation 20 payments/tick. These ceilings depend on provider quotas and latency; they are not production capacity guarantees.

Use the administrator operational console for cached worker health and existing evidence-required retries. Monitor last successful tick, backlog scheduled age, failed/refund review, stale leases and historical progress. Inspect sanitized scheduler/worker logs; do not log contact information, credentials or provider payloads. A failed tick preserves the last successful summary. A silent worker beyond the default five-minute threshold requires investigation. See [payment recovery](PAYMENT_RECOVERY.md) before intervening in unresolved payments.

## Optional activation boundaries

Destructive cleanup remains disabled by default and is independently controlled by the [retention runbook](RETENTION_OPERATIONS.md) and [approval matrix](RETENTION_APPROVAL_MATRIX.md). Review preview counts/protected records, owner-approved scope and a rollback/disable procedure before a separate activation. Deployment alone must not enable cleanup.

Public indexing remains in its existing configured state. Before any separate activation, verify host-specific robots, canonical and sitemap behavior on platform and business hosts, publication/privacy eligibility, wildcard DNS/TLS, no private URLs and preview/local exclusions. Sitemap implementation does not submit to search engines. Do not enable indexing merely to test a release.

## Release acceptance and rollback

Run the full Node suite, guarded build followed sequentially by type checking, ESLint, schema validation, migration/ledger acceptance, disposable payment/retention/lifecycle/appointment tests, database-connection acceptance and relevant HTTP/browser checks. Report unavailable production verification and independently tracked browser acceptance limitations. Never weaken assertions to release.

Confirm live webhook verification/delivery, idempotency account identity, scheduler authorization, notification retry behavior, provider quotas, connection pressure and graceful deployment drain. No mocked test proves these production properties.

Record PostgreSQL backup retention and restore ownership, recovery-point/recovery-time objectives, external-media recovery and a successful isolated restore drill. On rollback, restore reviewed code/configuration while preserving all financial records and operation identities; external charges and refunds are not undone by reverting code. Pause risky mutations if required, reconcile authoritative provider facts, then reopen deliberately. Do not reset database tables as rollback.

## Scaling

Current one-connection processes and a two-slot role support a single active web instance plus deployment overlap. A third connected process is intentionally rejected. More web/worker processes require a separately approved database-wide budget, maintenance reserve and new overlap/pressure acceptance. [Infrastructure operations](INFRASTRUCTURE_OPERATIONS.md) provides workload assumptions, measurement-based upgrade triggers and staged vertical/horizontal/pooler review. No live Render changes or additional recurring costs are required by the local implementation.

## Email retirement and administrator grants

Assignment 29 requires reviewed private `JOBFRAY_ADMIN_ACCOUNT_IDS` pins for interactive administrator access in addition to `JOBFRAY_ADMIN_EMAILS`. Do not infer privileges from mailbox reuse. Stage with `JOBFRAY_EMAIL_REUSE_ENABLED=0`, drain all older instances, retain a compatible rollback artifact, then enable `1` for immediate safe reuse. The existing previous-writer/paused-geography checkpoint is supported. Follow [the independent administrator recovery procedure](EMAIL_REUSE_AND_ADMINISTRATOR_RECOVERY.md), including fresh verification and trusted operator ID review. No original administrator session or published website is required. Do not roll back to old readers after verified email retirement writes; resetting the gate cannot merge or undo identities. Existing financial recovery, retention and indexing controls remain unchanged. No additional Render service or paid infrastructure is required.
