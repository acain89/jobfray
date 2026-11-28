# JobFray core application

Node 22, Next.js 16.4.6, React 19, strict TypeScript and Prisma 5.22.
Phase 3 adds a working local application with provider-independent core services.
Real financial checkout and production providers remain disabled.

## Review the functional application locally

Use synthetic data only. No existing database or provider credentials are needed.

```powershell
$env:JOBFRAY_SANDBOX='1'
$env:JOBFRAY_PUBLIC_ORIGIN='http://127.0.0.1:3211'
$env:NEXT_TELEMETRY_DISABLED='1'
npm.cmd run dev -- --hostname 127.0.0.1 --port 3211
```

Open `/register`, create a synthetic business account and use `/sandbox/inbox` for
mock email verification/recovery and customer phone codes. Sign in at `/login`.
See [simplified worker onboarding](docs/SIMPLIFIED_WORKER_ONBOARDING.md) for the six-step flow and declaration/privacy contracts.

The dashboard guides business setup, pooled capacity, offerings, website content,
design preview, publication, QR/sharing and notification preferences.

Mock exact-address fixtures:

- `100 Test Lane, Austin, TX 78701` (business location)
- `200 Customer Lane, Austin, TX 78701` (eligible mobile customer location)

ZIP fixtures: 78701, 60601, 10001, 94103. Unsupported addresses fail eligibility
verification; the mock never pretends to geocode arbitrary addresses.

Browse `/find`, open a published website, verify a synthetic customer phone, and
review a request. The explicit mock-payment button moves no money. Protected
confirmations reopen through fragment-based capability links in the local inbox.

Sandbox persistence lives only in ignored `artifacts/phase3-runtime/`, with atomic
file replacement and inter-process locking. It is a local verification adapter,
not a production database. Keep its signing keys with its state for recovery.
The sandbox must only be bound to loopback and must never be deployed publicly.

## Business model and policies

Business website creation/operation is free. No subscriptions, commissions,
Connect, customer accounts, internal messaging, employee assignment management,
taxes, discounts, extras, deposits or underlying-business payment collection.
New catalog entries are services with fixed prices, estimated price ranges or
custom quotes required. Mobile, storefront and combined fulfillment reuse the
existing scheduling and capacity infrastructure. Legacy modes remain for history.
See [service catalog contracts and acceptance](docs/SERVICE_CATALOG_SIMPLIFICATION.md);
[Phase 2 policies](docs/PHASE2_DECISIONS.md) describe the historical multi-mode model.

New appointment bookings use the immutable flat 300-cent policy
`jobfray-booking-fee-v3-2026-11-27`. Workers collect service payments independently;
JobFray absorbs processing expenses on its fee. Historical v2 amounts remain
unchanged. Quotes and quote acceptance are free; new quote Checkout is unavailable
until the free workflow is implemented. Tax treatment remains unresolved and is a
release prerequisite. See [versioned fee policy](docs/FLAT_BOOKING_FEE_V3.md).

All scheduled occupancy, buffers and turnaround fit one rolling 30-local-calendar-
day window including today. Holds last 15 minutes. DST gaps fail closed; repeated
times require an explicit occurrence. Overnight occupancy checks operating hours
at pickup/return/arrival endpoints, not continuously throughout an occupied stay.

## Verify

```powershell
npm.cmd test
npm.cmd run typecheck -- --incremental false
npm.cmd run lint
$env:DATABASE_URL='postgresql://unused:unused@127.0.0.1:9/never_connect'
$env:CHECKPOINT_DISABLE='1'
npm.cmd run schema:validate
npm.cmd run schema:proposal
npm.cmd run db:generate
npm.cmd run build
node scripts/http-smoke.mjs
node scripts/phase3-smoke.mjs
```

Use `NODE_OPTIONS=--import=./scripts/verification-network-guard.mjs` to block remote
and database networking during verification. The HTTP scripts sanitize child-server
environments. `phase3-smoke.mjs` can also target an already running local sandbox
via `JOBFRAY_SMOKE_ORIGIN`. It exercises all four real HTTP mock workflows.

## Production remains gated

The Prisma repository implements serializable transactions, stable advisory-lock
ordering, tenant-bound foreign keys and immutable snapshot writes. No database was
connected. `prisma/review/phase3-additive.sql` and `phase3-constraints.sql` are offline,
unapplied REVIEW artifacts outside historical migrations. Never apply them to an
existing database without separately authorized isolated-database verification.

`JOBFRAY_DATABASE_ENABLED=1` AND `JOBFRAY_RELEASE_DB_VERIFIED=1` gate production
repository activation. Do not set those flags for this phase. Production geocoding,
verification delivery, payments and notifications still fail closed. A real payment
adapter is not exposed through public HTTP routes. Object storage, notification
workers, background reconciliation, DNS/certificates and operational/legal/security
release checks are separate gates. The already installed `sharp` image decoder is
now a declared direct dependency; no package download was performed.

Read [architecture](docs/ARCHITECTURE.md), [database review](docs/SCHEMA_PROPOSAL.md)
and [Phase 3 report](docs/PHASE3_REPORT.md) for executed evidence and limitations.
Prior foundation/Phase 2 reports remain historical evidence of their earlier scope.


Phase 4 hardening and actual verification: [report](docs/PHASE4_REPORT.md).
Release configuration, worker authentication, migration safety and recovery:
[operational runbook](docs/OPERATIONS.md). Production-build local mock checks require
`JOBFRAY_LOCAL_TEST=1` as well as the sandbox flag, a loopback public origin and an
explicit `--hostname 127.0.0.1` listener. These are test-only settings, never deployment
settings. Production readiness remains gated.
