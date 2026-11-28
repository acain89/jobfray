# Assignment 15A - Final engineering audit and release preparation

Assessment date: November 28, 2026. Candidate branch: `feat/jobfray-rebuild`.
Intended production target (not queried here): Render service `srv-d851un6q1p3s73ebcqm0`, repository `https://github.com/acain89/jobfray`, canonical origin/Cloudflare zone `jobfray.com`. Re-verify current ownership/configuration before any future action.

Assignment 14 checkpoint: **`f8e7919a4fc2b7e6dbab8e6dd7b20583fea72635`**, message `feat: complete financial security and operational hardening`.

## Executive assessment

**New confirmed RELEASE BLOCKER (SEC-00): private operating-point inference.** Public discovery accepts high-precision query coordinates and decides service eligibility using the private business point. Result membership therefore forms a geographic oracle even though public DTOs omit coordinates. A bounded in-memory synthetic test inferred the configured point in 133 matcher queries, within 0.005 metres of the synthetic value; this is mathematical reconstruction of a configured test point, not a claim about real-world geocoder accuracy. No network requests, database connections or production records were involved. Production SQL uses the same private-point eligibility calculation. Do not launch until this privacy boundary is remediated and regression-tested.

The simplified service marketplace is implemented and has substantial local regression coverage. **Public production activation is not approved by this audit.** Production configuration, backup/restore readiness, deployed provider interoperability and physical-device acceptance are not established by local mocks. Legal/tax/retention decisions and explicit disposition of security exceptions remain required. No production credentials/settings were read, no live provider objects were created, and no production database was accessed.

The checkpoint reviewed the exact 54-path Assignment 14 inventory, source SHA-256 acceptance evidence, immutable historical migration/catalog prefixes, clean credential-pattern scan and preserved HTTP smoke convention. Its working tree was clean immediately after commit. Historical report statements about being uncommitted describe their original assignment dates; this report records the current checkpoint. This audit adds documentation and narrowly scoped test-generator corrections only; no product functionality or production behavior is changed.

Evidence levels used here:
- **Source verified:** actual active runtime and contract inspection, not documentation alone.
- **Locally exercised:** real local HTTP/browser/native PostgreSQL paths with synthetic data and mocked providers.
- **Historical local measurement:** earlier reproducible evidence, distinguished from this run.
- **Production unknown:** requires separately authorized dashboard/runtime/provider acceptance. Older production reports are historical evidence, not attestation of current state.

## Specification compliance matrix

| Approved requirement | Finding and evidence | Acceptance boundary |
| --- | --- | --- |
| Free worker registration/website ownership, no worker card | RETAIN/verified in `lib/core/security.ts` registration and `lib/core/onboarding.ts`; no Stripe setup step | Registration/onboarding/browser acceptance; no promise of universal 15-minute completion |
| Personalized JobFray subdomain only | `lib/domain/website.ts`, `lib/core/business.ts`, `proxy.ts`: lowercase/reserved validation, atomic uniqueness, published address immutability, canonical sharing | Real DNS/TLS and prior production addresses require deployed acceptance |
| Service-only new catalog | `lib/domain/service-catalog.ts`, `lib/core/business.ts`; retired new modes rejected server-side | Historical Rental/Reservation/paid-quote readers and SQL remain intentionally preserved |
| Fixed, estimated range, quote-required pricing | `lib/domain/service-catalog.ts` and catalog/selection/snapshot validators; integer cents and strict range order | Service price is informational; never the JobFray charge |
| Free quotes and structured responses | `lib/core/quotes.ts`, `lib/domain/quotes.ts`; no Checkout in submit/respond; seven-day request/response validity | Gate remains closed until separately authorized production acceptance |
| Flat 300-cent appointment booking | `lib/domain/fee-policy.ts`, `lib/core/booking.ts`, Stripe create contract and immutable snapshots | Historical policy reader still validates 200/300/400/500 cents; tax liability unresolved |
| No customer account/mandatory contact verification | Customer browser/capability contracts, `app/api/core/route.ts`, quote and booking UI | Contact values are unverified, not identity; phone accuracy confirmation is not ownership verification |
| No Connect, merchant service payment, commissions/subscriptions | Active `lib/integrations/stripe.ts` creates own-account card Checkout and rejects application/transfer/destination structures | Legacy database subscription/card fields are inactive compatibility records, not active onboarding |
| No retail/cart/inventory/custom-domain creation | Active catalog/onboarding/builder routes contain no such creation workflow | Historical schema/old documentation must not be mistaken for current capability |
| Independent worker service-payment collection | Immutable disclosures in `lib/core/model.ts`, service/booking display and Terms | Only booking-fee accounting exists; no worker revenue dashboard |
| Approved marketing | `app/page.tsx`, `app/for-businesses/page.tsx`, `app/find/page.tsx`, `app/booking-fee/page.tsx`, `components/BusinessExperience.tsx`, `components/MarketplaceCopy.tsx`, `components/BookingFeeHelp.tsx` | Verbatim copy and terminology regressions/browser acceptance; no guaranteed growth claims |
| Cancellation/refund/rescheduling | `lib/core/appointments.ts`, `lib/core/refund-authorization.ts`, `lib/core/payment-operations.ts` | Customer cancellation nonrefundable by default subject to law; worker cancellation/approved no-show refund; worker-attested agreement required to reschedule, no extra fee |
| Privacy/self-reported credentials/genuine reviews | Direct public-field redaction and genuine review/declaration controls exist, but private-point inference is reproduced (SEC-00) | Privacy release blocker; no independent licensing verification or comprehensive image screening claimed |

File names in this matrix identify implementation boundaries; the source-reference appendix records exact existing paths/line references. A failed local check or missing production attestation is not silently treated as verified.

## Journey acceptance and financial coverage

| Journey | Actual local coverage | Limits |
| --- | --- | --- |
| Worker registration - verification - six-step setup - service/hours - live designer - subdomain - publication/share | `onboarding-browser.mjs`, catalog/browser and website routing tests; nonce-owned file and native restricted-role tests | Email delivery, human setup time and real wildcard host not proven by mocks |
| Direct discovery - website - fixed/estimated service - availability/contact/bot - Checkout - verified confirmation | `discovery-browser.mjs`, `appointments-browser.mjs`, current HTTP application smoke; actual local APIs and mock payment adapter | No real card charged; Turnstile uses official-style mocked/sandbox verification |
| Free quote - worker notification queue - structured response - protected email-link capability - slot - paid confirmation | `free-quotes-browser.mjs`, quote PostgreSQL tests and provider tests | Durable email is inspected, not a claim of inbox delivery; no paid quote-only transaction |
| Rescheduling - completion - verified review | Appointment/domain and dashboard browser tests | Agreement is recorded worker attestation, not an independently authenticated customer signature |
| Customer/worker cancellation, no-show review/refund | Appointment and financial hardening tests; admin authorization and tenant negatives | Provider refund confirmation mocked; no live refund/claim created |
| Abandoned/expired/late paid attempts and retries | Appointment, quote, financial-worker and historical fee tests | Capacity is authoritative; late success cannot overbook and routes to durable remediation |

### Financial invariants and production subscriptions

Server-generated immutable snapshots determine the charge. Provider signatures use original raw body, timestamp tolerance and rotating secrets. Account/environment/currency/request/Session/PaymentIntent/charge/recorded-amount bindings are checked independently. A browser redirect never proves payment. Original financial facts are never repriced or overwritten. Fresh provider observations are appended; current state is a projection, not a second ledger.

Refunds subtract successful amounts and reserve pending amounts, use one payment-scoped authorization/job, stable persisted amounts/keys and fenced leases. New retry generations require authoritative failed/canceled evidence. Disputes preserve status/amount/deadline and provider restrictions. An external refund changes financial status without silently canceling the appointment. Gross, actual provider expense, refund/dispute adjustments and unknown tax/after-tax values remain distinct. No payout-to-bank settlement completeness is claimed.

Configure the dedicated own-account **snapshot** webhook destination at `https://jobfray.com/api/stripe/webhook` using the existing pinned API version **`2026-11-18.endive`**, not thin payloads or connected-account events. Subscribe explicitly to all supported names:

```
checkout.session.completed
checkout.session.async_payment_succeeded
checkout.session.async_payment_failed
checkout.session.expired
payment_intent.succeeded
payment_intent.payment_failed
charge.succeeded
charge.refunded
charge.refund.updated
refund.created
refund.updated
refund.failed
charge.dispute.created
charge.dispute.updated
charge.dispute.closed
charge.dispute.funds_withdrawn
charge.dispute.funds_reinstated
```

These match `FINANCIAL_EVENTS` in `lib/core/financial-reconciliation.ts` and were checked against official [event types](https://docs.stripe.com/api/events/types). The implementation requires snapshot envelope/resource identifiers; choosing thin events is incompatible. Stripe documents unordered/duplicate delivery and raw-body signature requirements in its [webhook guide](https://docs.stripe.com/webhooks). Nonfinancial test delivery alone cannot prove financial reconciliation. No live Stripe call was made for this assessment.

## Database inventory and migration integrity

The Prisma schema intentionally contains legacy job-board models in addition to active Jf document-backed tables. They are not an authorization to revive obsolete workflows. SQL-only triggers/checks/projections/indexes are essential: Prisma schema validation or an empty schema diff alone is insufficient.

| Order | Migration | SHA-256 | Purpose |
| --- | --- | --- | --- |
| 1 | `20260516223821_init_jobfray_schema` | `7864abc86ff734cd886ba551364ad7d14a918fc37df9879d453e67061dcb1cc4` | Original legacy job-board schema; preserve |
| 2 | `20260517040409_add_worker_interests` | `de96d6117b0cd3863d572a189bc9021d0acc903da0afa6b39ce4a0910767a4e4` | Legacy interest relationships; preserve |
| 3 | `20260517204527_stripe_setup` | `c61005119e9989314cbebe6075753225d23ca92df578dc7f8ea9e6f4035cf294` | Legacy Stripe setup fields; preserve |
| 4 | `20261124000100_four_mode_foundation` | `af1469a17cbee1d604f5806e0e46a185cfdb5c9f98cbf48fdd1ae72bedaf25f7` | Jf four-mode document persistence and financial constraints |
| 5 | `20261124000200_persistence_hardening` | `809f557ca5a7a41a6a563ea1813181271016ed7081e923654bcbd963a9b7b867` | Immutable history, integrity and persistence guards |
| 6 | `20261124000300_provider_operations_and_discovery` | `5baec47d61fe8a8370da4a427ea7097de6e7a8bf850483653017764613bb9d36` | Provider operations, geographic/text directory projection and indexes |
| 7 | `20261124000400_browser_request_capabilities` | `d654fcaca6f9a240bc12adf49749fb9e8169e22bf4918b868f73d85a7d716c80` | Browser-bound request capability support |
| 8 | `20261127000100_flat_booking_fee_v3` | `594b6d99d41bc03b09cf05a24cfeff6c7223071cd0054202041c1a9c62ad2b70` | Versioned flat 300-cent new appointment fee; old policy preserved |
| 9 | `20261127000200_service_catalog_v2` | `a5a1697a94d752f6aa6c579dd2472914e26a70c901ffab0ef1e844226d51b2d1` | Service-only new catalog, estimated ranges and projections |
| 10 | `20261127000300_worker_onboarding_v2` | `3b7def9a2d37819c37b03b6b9f18ed255806c2b458e43f04b406df3e2e033ab5` | Worker onboarding/declarations and compatibility validation |
| 11 | `20261128000100_free_quote_conversion` | `2a8da30b6f5816106b01adcb06fd8455201f69d23e1f1fb6e572fca662145896` | Free quotes, structured terms and immutable conversion binding |
| 12 | `20261128000200_appointment_lifecycle` | `0d9a67e72f2c06544a6fed590a58022a8c633de94dcd36c9300813e04ef93c34` | Appointment lifecycle, history and replacement capacity slots |
| 13 | `20261128000300_verified_booking_reviews` | `33100c96e4136e4fd20c0c1d86b1c1c1b70f0138540a3426da5d38697688cc60` | Paid completed-booking reviews and immutable moderation evidence |
| 14 | `20261128000400_financial_operational_hardening` | `9b65de8891e876991a93aacf38806fda9859befce8535bcf1af373c17a0c6464` | Financial observation integrity, report/job indexes and terminal delivery state |

Migration checksums are compared with committed bytes by the acceptance harness; schema checksum and 15 catalog boundaries are also checked. Historical 200/300/400/500-cent paid records and a paid quote fixture are seeded before upgrades; original financial-row hashes remain unchanged after later migrations. Upgrade acceptance includes intermediate catalog boundaries and the representative populated version-3 fee state, not an inspection of the unknown current production dataset. Fresh installs and native domain tests use new empty PostgreSQL 17 storage and restricted nonce-bound roles. These tests cannot establish that every unobserved production document will migrate successfully: the preflight below remains mandatory.

### Production migration runbook - NOT executed

1. Obtain explicit release/migration authorization for JobFray only. Record the exact reviewed commit, database service identity, PostgreSQL major version, current deployed commit, current migration ledger/catalog, roles, TLS trust and pool budgets. Keep public maintenance, Checkout and indexing restrictions; pause new provider writes/scheduling in a coordinated approved window while preserving inbound webhook evidence or planned retry recovery. Do not let a rollback web process write concurrently with an incompatible migrator.
2. Confirm every applied migration name/checksum is an exact contiguous prefix of this 14-file inventory; reject unknown, edited, failed or rolled-back ledger entries. Inspect historical documents for contract compatibility on a restored isolated copy. Verify `cube`, `earthdistance`, `pg_trgm`, trusted schema ownership and available migration privileges. Do not modify old files or mark unknown history as applied.
3. Verify current backup plan, recovery window, latest usable restore point and encrypted logical export. Store checksum, creation time, access policy and migration-ledger/catalog/immutable row-count/hash evidence. Rehearse restoration into an isolated database with outbound providers/schedulers disabled. Verify representative financial snapshots/events/refunds, appointments, quote capabilities, media references and role ACLs. Record actual RPO/RTO, not estimates. A backup without a successful restore rehearsal is insufficient.
4. Use a separately authorized short-lived owner/migration connection with strict certificate/hostname verification, not the web app credential. Keep secrets out of shell history, command arguments, files and logs; use the already approved secure runtime environment. The web process must continue to use restricted `jobfray_app` and its two-connection pool. `JF_MIGRATION_DATABASE_URL` is migration-tool input only, never a Render web variable.
5. Run local Prisma `migrate status` against the approved target through the migration-only environment, then execute **only pending** migrations in inventory order using the repository-pinned `node node_modules/prisma/build/index.js migrate deploy` with its temporary migration-only `DATABASE_URL`. Do not run reset, db push or seed. Rehearse this precise path on the isolated restored dataset first. The old Phase 6B initializer intentionally rejects nonempty databases and is **not** an upgrade migrator for an operating service; do not bypass its empty-database guard.
6. Do not assume each file is transactional: inspect the SQL and migration engine result. After completion, independently verify all 14 checksums, no failed/unfinished ledger entry, final SQL catalog/constraints/indexes/triggers, Prisma alignment, effective restricted-role permissions and immutable row evidence. Verify directory projections and relevant query plans, then invoke the authorized read-only runtime database acceptance path under strict TLS. It uses the current baseline and does not execute migrations.
7. Deploy only the reviewed application commit, keep maintenance and new customer writes restricted, and run nonmutating health/readiness/ingress checks before separately authorized synthetic/provider acceptance. Do not promote `JF_PENDING_DATABASE_URL` or alter active URLs merely because local migrations passed.
8. On any unexpected statement, timeout, ledger/catalog mismatch or preservation discrepancy: stop subsequent migrations/new writes; preserve logs and provider event evidence. Inspect for partial DDL/data application. Do not blindly rerun SQL, issue `migrate resolve`, edit history or drop constraints. Prepare an explicitly reviewed forward repair or restoration plan.
9. Application rollback and database recovery are separate decisions. Additive migrations are retained; older code may not understand FAILED outbox state/new document kinds. Validate that an identified prior commit is compatible before traffic rollback. Never reverse migrations or restore a stale database while accepting payments. If restoration is necessary, recover into a distinct isolated target, reconcile provider activity after the restore point and explicitly authorize cutover. Preserve the original database as evidence until disposition is approved.

Render documents PITR for paid databases and no recovery on Free compute; its currently documented workspace windows are three days for Hobby and seven for Pro or higher. Recovery creates a new database. Actual JobFray plan/window/export/restore availability was not queried. Verify them in the owner dashboard before release; do not infer entitlement from this documentation. [Render backup and recovery](https://render.com/docs/postgresql-backups).

## Production configuration matrix

No actual environment values were read or displayed. `Required` means required for the named enabled capability, not permission to enable it. `Optional` never means an implicit bypass. Syntax validation is distinct from provider acceptance. Source contracts are `lib/core/configuration.ts`, `lib/integrations/configuration.ts`, `lib/core/database-acceptance.ts`, `lib/core/abuse.ts`, `scripts/production-worker.mjs` and `workers/jobfray-ingress.mjs`.

| Exact variable | Responsible service | Purpose | Requirement | Classification | Expected format | Validation method | Gate/dependency |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `NODE_ENV` | Render | Runtime security semantics | Required | Public | production | Node/Next runtime | All production boundaries |
| `DATABASE_URL` | Render - PostgreSQL | Restricted application connection | Required for persistence | Secret | Dedicated jobfray database, jobfray_app, approved external host; strict TLS; pool 2 | verifiedDatabaseURL + acceptDatabase identity/TLS/ACL/catalog | JOBFRAY_DATABASE_ENABLED + JOBFRAY_RELEASE_DB_VERIFIED |
| `JF_PENDING_DATABASE_URL` | Render acceptance | Candidate connection before approved cutover | Optional staged acceptance | Secret | Same restricted database contract | Authenticated /api/acceptance POST; no migrations | JOBFRAY_ACCEPTANCE_ENABLED |
| `JF_MIGRATION_DATABASE_URL` | Owner migration process only | Scoped owner migration/diagnostic input | Only migration tooling | Secret | Approved jobfray_owner URL; strict target/TLS | targetFrom; ledger/catalog preflight; initializer is empty-only | Separate explicit migration authorization |
| `JOBFRAY_DATABASE_ENABLED` | Render | Activate persistent runtime | Required gate | Public | 0 or 1; stay closed until accepted | validateConfiguration + runtime | JOBFRAY_RELEASE_DB_VERIFIED |
| `JOBFRAY_RELEASE_DB_VERIFIED` | Render | Explicit database acceptance attestation | Required gate | Public | 0 or 1; 1 only after current acceptance | Configuration plus independent acceptance evidence | Persistence |
| `JOBFRAY_PRODUCTION_PROVIDERS` | Render | Select actual provider adapters | Required gate | Public | 0 or 1 | providerConfiguration; excludes sandbox | Verified persistence |
| `JOBFRAY_PROVIDER_OPERATIONS_ENABLED` | Render / alternate scheduler | Authorize outbound provider work | Required gate | Public | 0 or 1 | Configuration; transport rejects when not 1 | JOBFRAY_PRODUCTION_PROVIDERS + JOBFRAY_RELEASE_PROVIDERS_VERIFIED |
| `JOBFRAY_RELEASE_PROVIDERS_VERIFIED` | Render / alternate scheduler | Explicit provider acceptance attestation | Required gate | Public | 0 or 1 | Evidence required; flag alone is not verification | Provider operations/readiness |
| `JOBFRAY_CHECKOUT_ENABLED` | Render | New customer financial Checkout | Required gate | Public | 0 until separately authorized | requireCheckout + validation | Verified providers + production abuse protection |
| `JOBFRAY_FREE_QUOTES_ENABLED` | Render | Public free quote submission/response | Required gate | Public | 0 until separately authorized | freeQuotesEnabled + core route | Verified providers + production abuse protection |
| `JOBFRAY_PUBLIC_INDEXING_ENABLED` | Render build/runtime | Robots/sitemap/metadata indexing | Required gate | Public | 0 until public release approval | Configuration and robots/metadata tests | Production provider env + both release attestations |
| `JOBFRAY_SANDBOX` | Render/local preview | Select synthetic file/mock runtime | Optional; forbidden production | Public | 0/unset production; 1 loopback only | localSandboxAllowed; assertLocalTestBinding | No production database/provider combination |
| `JOBFRAY_LOCAL_TEST` | Local validation only | Permit production-build loopback sandbox | Optional; forbidden production | Public | 0/unset production | Explicit loopback Next CLI listener required | Sandbox only |
| `JOBFRAY_PROVIDER_ENV` | Render | Stripe environment binding | Required providers | Public | staging or production | Reject key/environment mismatch; API livemode/account checks | Provider selection |
| `JOBFRAY_PUBLIC_ORIGIN` | Render / alternate scheduler | Canonical platform origin | Required | Public | https://jobfray.com, no path/query/credentials | providerConfiguration and worker origin equality | Trusted canonical routing |
| `JOBFRAY_BASE_HOST` | Render / alternate scheduler | Canonical hostname | Required | Public | jobfray.com | Origin/host matching and host validation | Canonical routing |
| `JOBFRAY_EDGE_SECRET` | Render + Cloudflare Worker secret | Trusted ingress assertion | Required | Secret | Dedicated random string at least 32 chars | trustedPrincipal timing-safe comparison; spoof/bypass tests | All production requests except GET/HEAD health |
| `JOBFRAY_WORKER_KEY` | Render + Cloudflare Worker / alternate scheduler | Bearer worker/acceptance authentication | Required workers | Secret | Dedicated random string at least 32 chars | authorizeWorker timing-safe digest; negative API tests | Authenticated workers/acceptance |
| `JOBFRAY_WORKER_MODE` | Render / alternate scheduler | Permitted execution tier | Required for scheduled execution | Public | read_only, nonfinancial or financial; no default | workerMode + runtime gate equality | Financial mode requires DB/provider verification |
| `JOBFRAY_REFUND_PROCESSING_ENABLED` | Render | Authorize provider refund writes independently | Required gate | Public | 0 or 1; remains restricted pending acceptance | Configuration and financial worker processRefunds | financial mode + verified provider operations |
| `JOBFRAY_ADMIN_EMAILS` | Render | Verified-account administrator allowlist | Required administration/providers | Internal nonsecret | Comma-separated valid normalized emails; no whitespace | Verified session + exact allowlist on every protected operation | Administrator operations |
| `JOBFRAY_CONFIRMATION_KEY` | Render | Deterministic booking/quote capability signing | Required persistence | Secret | Dedicated random at least 32 chars | Configuration, HMAC/hash matching; capability tests | Persistence/receipts |
| `JOBFRAY_CONFIRMATION_KEY_VERSION` | Render | Current signing key identifier | Required operationally | Public | Lowercase alphanumeric/hyphen, 1-40; compatibility default v1 | Configuration and recorded version reader | Capability issuance/rotation |
| `JOBFRAY_CONFIRMATION_PREVIOUS_KEYS` | Render | Historical signing-key lookup | Optional unless old versions exist | Secret | JSON object, at most 8 approved version-to-key pairs, each at least 32 chars | previousConfirmationKeys; historical capability tests | Preserve existing receipt/quote access |
| `JOBFRAY_CUSTOMER_ID_KEY` | Render | Signed anonymous browser IDs/keyed abuse hashes | Required public submissions | Secret | Dedicated random at least 32 chars; no surrounding whitespace | CustomerIdentity and configuration | Checkout/free quotes + abuse protection |
| `STRIPE_SECRET_KEY` | Render | Own-account Stripe API requests | Required Stripe provider | Secret | sk_/rk_ test credential in staging or live credential in production | Prefix/livemode/account checks, never client code | Authorized provider operations |
| `STRIPE_ACCOUNT_ID` | Render | Expected dedicated account identity | Required Stripe provider | Internal nonsecret | acct_ identifier from intended JobFray account | Authenticated account GET equals configured identity | Every provider reconciliation/write |
| `STRIPE_WEBHOOK_SECRETS` | Render | Webhook verification/rotation | Required webhook | Secret | Comma-separated whsec_ values | Raw-body HMAC + timestamp; old/new rotation tests | Signed webhook processing |
| `STRIPE_INTEGRATION_IDENTIFIER` | Render | Stable integration binding | Required Stripe provider | Internal nonsecret | Approved stable identifier; preserve existing value | Checkout request/provider contract and metadata | Stripe creation/acceptance |
| `TURNSTILE_SITE_KEY` | Render/browser public config | Managed challenge widget | Required public submissions | Public | Dedicated production widget site key | Widget renders on canonical host; token action tests | Checkout/free quotes |
| `TURNSTILE_SECRET_KEY` | Render | Server Siteverify | Required public submissions | Secret | Matching real secret; testing secrets rejected in production | success + jobfray.com hostname + booking/quote action + age/replay | Checkout/free quotes |
| `RESEND_API_KEY` | Render | Durable email delivery | Required email | Secret | Dedicated valid sending credential; administrative scope not required | Actual authorized send/provider acceptance and inbox receipt | Provider operations |
| `JOBFRAY_EMAIL_FROM` | Render | Verified email sender | Required email | Public | Approved sender under authenticated domain | Provider configuration + real sender/domain delivery acceptance | Email delivery |
| `CLOUDINARY_CLOUD_NAME` | Render | Dedicated image namespace | Required images | Public | Lowercase cloud-name format | Cloudinary constructor and verified account/asset ownership | Provider operations |
| `CLOUDINARY_API_KEY` | Render | Signed image API identity | Required images | Secret operational credential | Matching account API key | Signed upload/protected read/deletion acceptance | Provider operations |
| `CLOUDINARY_API_SECRET` | Render | Image request signing | Required images | Secret | Secret paired with API key | Sorted SHA-256 signing and authenticated asset contract | Provider operations |
| `GEOCODIO_API_KEY` | Render | US ZIP/address geocoding | Required geographic validation | Secret | Dedicated valid server key | Bearer API; accuracy/type/country/ambiguity/point bounds | Provider operations |
| `VAPID_PUBLIC_KEY` | Render | Web Push application server identity | Optional feature; complete set required | Public | Valid base64url P-256 public key | Configuration completeness + enrollment/send acceptance | Push enabled |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Render build/browser | Browser-visible VAPID identity | Required when push enabled | Public | Exactly equal to VAPID_PUBLIC_KEY | Configuration equality; rebuilt browser artifact | Push enrollment/build |
| `VAPID_PRIVATE_KEY` | Render | Push signing | Required when push enabled | Secret | Matching private key; never NEXT_PUBLIC | Provider key initialization and actual delivery | Push delivery |
| `VAPID_SUBJECT` | Render | Push contact subject | Required when push enabled | Public | mailto:notifications@mail.jobfray.com | Web Push adapter initialization | Push delivery |
| `JOBFRAY_QUOTES_PER_WORKER_24H` | Render | Worker/browser rolling quote limit | Optional override | Public | 1-100; default 3 | abusePolicy integer bounds; atomic rolling tests | Abuse protection |
| `JOBFRAY_QUOTES_PLATFORM_24H` | Render | Platform/browser rolling quote limit | Optional override | Public | 1-100; default 10 | abusePolicy integer bounds; atomic rolling tests | Abuse protection |
| `JOBFRAY_QUOTES_IP_24H` | Render | Trusted-IP quote budget | Optional override | Public | 1-1000; default 100 | abusePolicy integer bounds; atomic rolling tests | Abuse protection |
| `JOBFRAY_BOOKING_ATTEMPTS_15M` | Render | Browser booking budget | Optional override | Public | 1-1000; default 20 | abusePolicy integer bounds; atomic rolling tests | Abuse protection |
| `JOBFRAY_BOOKING_IP_15M` | Render | Trusted-IP booking budget | Optional override | Public | 1-1000; default 100 | abusePolicy integer bounds; atomic rolling tests | Abuse protection |
| `JOBFRAY_FAILED_CHALLENGES_15M` | Render | Browser challenge-failure budget | Optional override | Public | 1-1000; default 10 | abusePolicy integer bounds; atomic rolling tests | Abuse protection |
| `JOBFRAY_FAILED_CHALLENGES_IP_15M` | Render | Trusted-IP challenge-failure budget | Optional override | Public | 1-1000; default 50 | abusePolicy integer bounds; atomic rolling tests | Abuse protection |
| `JOBFRAY_ACCEPTANCE_ENABLED` | Render | Temporary authenticated DB/ingress/raw-body probes | Optional; off normally | Public | 0 or 1 | Worker auth + trusted ingress; read-only/synthetic paths | Acceptance window only |
| `RENDER_GIT_COMMIT` | Render supplied | Deployment identity evidence | Required deployment attestation | Public | Exact reviewed full Git SHA | Render readback + authenticated worker/acceptance result | Release identity |
| `NEXT_TELEMETRY_DISABLED` | Render/build | Disable framework telemetry | Optional | Public | 1 | Build environment inspection | No functional authorization |
| `ROUTING_MODE` | Cloudflare Worker | Public maintenance versus live routing | Required release control | Public | maintenance until approved; only live opens public routing | Worker API readback + public/preview requests | Public activation |
| `SCHEDULER_ENABLED` | Cloudflare Worker | Cron execution enablement | Required scheduler gate | Public | 0 or 1 | Cron readback + authenticated execution report | No scheduling without explicit approval |
| `SCHEDULER_MODE` | Cloudflare Worker | Explicit cron execution tier | Required if enabled | Public | read_only, nonfinancial or financial; no default | scheduledMode plus response mode/executionAccepted | Must match app authorization |
| `WEBHOOK_INGRESS_ENABLED` | Cloudflare Worker | Allow dedicated raw Stripe route through maintenance | Required when accepting webhook obligations | Public | 0 or 1 | Exact canonical webhook path + signature/raw-body acceptance | Webhook only; not public Checkout |
| `ACCEPTANCE_ENABLED` | Cloudflare Worker | Temporary operator ingress tests | Optional; off normally | Public | 0 or 1 | Worker bearer auth and app acceptance gate | Controlled acceptance |
| `PREVIEW_ENABLED` | Cloudflare Worker | Private owner preview through maintenance | Optional | Public | 0 or 1 | Signed expiring preview cookie + negative tests | Private preview only |
| `JOBFRAY_PREVIEW_KEY` | Cloudflare Worker secret | Preview authentication and HMAC | Required only for preview | Secret | 43-character base64url key | previewConfigured; timing-safe MAC; expiry | PREVIEW_ENABLED |

There is no separate environment secret for request/review capabilities: random tokens are stored hashed, booking/quote capabilities use the versioned confirmation keys, and anonymous browser IDs use their independent key. Host-only `__Host-` cookies intentionally avoid a parent-domain shared cookie; customer submission flows return to the canonical platform. Do not add a Domain attribute to make cookies cross subdomains.

PostgreSQL role connection limit, SSL policy/trust anchor, extensions/ACLs/backups; Stripe endpoint subscriptions/API version/card-only configuration; Cloudflare zone/Worker routes/certificates/cron; Resend DNS authentication; image account eligibility; Geocodio license/data-source acceptance are **provider settings, not invented environment variables**. The Worker uses literal `jobfray.com` routing plus zone routes; there is no configurable custom-business-domain runtime. Production database host/role/TLS values are deliberately target-pinned in code and require reviewed changes if the actual service differs.

No destructive-retention scheduling variable exists in the supported worker modes. Existing cleanup functions have no implicit `full` scheduler fallback. Approval of a schedule and an explicit safely scoped execution path is a separate prerequisite, not a reason to reactivate the removed mode. All actual production settings are unknown in this assignment.

## Provider acceptance runbooks - future authorization required

Use only dedicated JobFray resources. Record the reviewed commit, environment, account identifiers and sanitized outcomes. Never put secrets/capabilities in screenshots, logs or support reports. Start under public maintenance with new Checkout/indexing restricted. Account dashboards/credential readback and every outbound test are separate authorized work; none is executed by this report.

### Stripe Checkout, events, refunds and reconciliation
1. With authorized read-only access, verify the dedicated account, live/test environment, readiness/capabilities, endpoint ownership and any remaining legacy obligations. Do not modify RF/RFL or disable a destination based solely on a quiet delivery graph. Preserve the historical $2 canary and its financial evidence.
2. Compare actual Render environment and deployed commit to the matrix; verify all 17 exact snapshot subscriptions and pinned API version above. Read back configuration; verify the dedicated signing secret without displaying it. Preserve raw webhook forwarding through maintenance. A manually signed synthetic infrastructure probe verifies byte/signature preservation, not actual Stripe event delivery.
3. In a separately authorized Stripe sandbox, exercise card-only Checkout, approved $3 amount binding, successful and failed payments, expiration, late success, duplicate/reordered deliveries, partial/full/external/failed refunds and dispute lifecycle. Assert one immutable payment/booking, remaining refund arithmetic, durable queues and provider-fact readback. No Connect/subscription/merchant payment parameters are permitted.
4. Verify actual signed provider-delivered financial events at the rebuilt deployed endpoint and subsequent worker completion. Compare original Stripe Session/PaymentIntent/charge/refund/dispute/balance IDs to scoped records; browser return alone fails acceptance. Provider dashboard test events may have synthetic IDs and cannot stand in for a real compatible object graph.
5. A production charge/refund requires separate explicit authorization, a defined amount/test budget and owner-completed Checkout. No such authorization is supplied by this audit. Keep public maintenance; constrain test access, avoid retries that create another charge, preserve idempotency and restore restricted Checkout afterward. Tax treatment must be resolved before claiming the production fee contract is complete.
6. Reconcile gross/actual fees/refunds/dispute adjustments and availability status from provider facts. Use UTC report pagination/export and note unknown tax/after-tax amounts. Refunds need authoritative completion, not initiation. Observe an actual scheduled pass and durable attention/failure recovery. Never issue an unnecessary refund to test read-only settlement; the historical canary's December 2 availability/settlement procedure remains read-only and separately authorized.
7. Record dispute deadlines and manually reviewed response ownership. Do not create a live dispute or submit evidence automatically. No bank-payout settlement claim follows merely from charge availability.

### Turnstile
1. In the Cloudflare dashboard, verify the dedicated managed widget and allowed **canonical** hostname `jobfray.com`; business-site actions return to the platform rather than sharing auth cookies. Verify the actual site/secret pairing; never ship the secret to a browser or use official testing secrets in production.
2. With authorized nonfinancial test submissions, verify widget actions `quote` and `booking`, Siteverify hostname/action checks and real challenge timestamps. Test expired/invalid/reused tokens and direct API bypass; expect rejection without an accepted quote or Checkout creation. Production booking tests must not proceed to a charge without separate authorization.
3. Test provider timeout/unavailability and retry messaging; fail closed rather than bypass. Verify trusted-IP assertions and atomic replay/rate persistence across app instances. Cloudflare documents mandatory server verification, 300-second validity and single-use tokens in [Siteverify guidance](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/). Local tests additionally enforce a durable token-digest replay guard.

### Resend and secure links
1. Verify sender/domain authentication through the authorized owner dashboard; preserve all email DNS records and DNS-only status. Sending-only keys need not pass administrative `/domains` access: a restricted-key 401 is not proof sending is broken.
2. Authorize one administrator test email through the actual adapter/outbox using a stable idempotency key. Record provider acceptance/message ID, then owner-confirm actual inbox receipt. Delivery/complaint status is distinct from provider acceptance.
3. With authorized synthetic registrations/quotes/appointments, inspect verification/reset/quote/receipt links on the intended HTTPS origin. Verify correct scoped record access, no pre-booking contact leakage, expiry/revocation where implemented and no tokens in query-string logs. Forwarding a bearer receipt link intentionally transfers access; handle under the capability decision register.
4. Verify bounded retry/permanent rejection handling and manual remediation controls. Do not repeatedly send to invalid addresses or reset uncertain sends outside their idempotency window.

### Web Push
1. Verify matching public VAPID values and valid private pair/subject before build; public build-time identity changes require rebuild and may require device resubscription. Never display the private key.
2. On a physical supported Android browser or installed iOS PWA, sign in as an authorized worker, explicitly enroll notifications and inspect permission/subscription status. iOS requires a supported OS/browser and installed Home Screen context; do not promise support based on simulation.
3. Authorize one synthetic worker notification through the durable queue; verify actual device receipt, correct dashboard destination, no private job/customer payload on the lock screen and no repeated delivery on replay. Verify invalid subscription 404/410 deactivation and denied/unsupported states. No push is required to treat the dashboard as authoritative.

### Cloudinary and images
1. Read-only verify the dedicated cloud/API key/secret pairing under owner access. Authorize a small synthetic image upload via the deployed application, not a broad account operation.
2. Verify accepted JPEG/PNG/WebP is re-encoded to WebP without metadata, tenant-owned authenticated asset identity, protected app retrieval and expected public gallery rendering. Unauthorized quote/other-tenant media, unsigned/tampered/expired delivery access must fail.
3. Delete only the newly created owned test asset under explicit authorization; preserve unrelated gallery/quote media. Verify provider deletion and durable evidence. Review image-pixel contact information manually; re-encoding is not OCR/moderation.

### Geocodio and service areas
1. Confirm the dedicated account/key, permitted data sources, commercial map-free stored-coordinate use and current provider privacy terms through authorized account/legal review; do not assert permanent-storage entitlement from billing status alone.
2. Authorize one nonpersonal US ZIP and one public street-address request through the actual adapter. Verify result country, accuracy >=0.9, ZIP `place` match or accepted exact-address accuracy type, ambiguity rejection and coordinate bounds. No names/notes/phones/photos should be sent.
3. Verify preliminary ZIP-radius matches and final exact mobile-address eligibility independently, including per-service radii and combined storefront/mobile behavior. Do not publicly expose precise operating coordinates or private addresses. Provider data/error behavior remains a production acceptance item.

### DNS, TLS, ingress and canonical hosts
1. With authorized read-only account access, verify JobFray zone/account, DNS recovery snapshot, apex/www/wildcard records, Render custom-domain registrations and certificates. Preserve mail authentication/Resend records; do not copy a domain pattern to unrelated resources.
2. Confirm visitor and origin TLS separately. Cloudflare Universal SSL covers apex and first-level names, not arbitrary deeper labels; actual certificate issuance and Render wildcard/origin handling must be verified. Use strict origin certificate/hostname validation. [Cloudflare Universal SSL scope](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/enable-universal-ssl/).
3. Verify canonical HTTPS redirects, tenant root, production `/sites/slug` compatibility redirect, reserved labels, unknown hosts and query semantics without loops/open redirects. Worker must strip all client-supplied JobFray auth assertions and derive IP from trusted Cloudflare metadata.
4. Verify actual direct-origin denial and forged header rejection on API, media, page and webhook routes. A Worker alone is not origin-bypass protection; application `requireTrustedIngress` plus restricted/default-host origin settings must be tested. The public GET/HEAD liveness endpoint is an intentional data-free exception.
5. Verify no-store/no caching for authenticated/private/quote/checkout/confirmation responses, raw webhook bytes/signatures and host-only cookies. Keep maintenance active during all acceptance. Browser previews must not become a public bypass. Disable temporary acceptance controls afterward.

### Scheduled workers
1. Read back exactly one intended one-minute scheduler, its service identity, explicit mode, authentication and app gates. Avoid an unintended simultaneous alternate Node cron. Never use legacy `full` mode.
2. Verify read-only mode first, then separately authorize nonfinancial and financial processing according to required obligations. Read back mode/commit, cron source/timestamp and durable `financial-worker:minute` completion/lease status. A client timeout does not prove server rollback.
3. Verify bounded batches, recovery of expired leases, no overlapping unsafe financial actions, terminal failure visibility and queue-age monitoring. Only separately authorized corrective refunds may use the refund gate. Do not activate destructive cleanup/retention through these modes.

## Security release assessment

No new production financial/authentication/tenant-policy fix is made in this audit. Tests probe real application boundaries locally; production configuration is not assumed from historical reports.

| ID / classification | Finding / evidence | Required disposition |
| --- | --- | --- |
| SEC-00 RELEASE BLOCKER | Public search membership can reveal the private operating point despite coarse displayed distance/omitted coordinates; synthetic reproduction succeeds in 133 matcher queries | Remediate the discovery oracle and verify HTTP/native parity before public launch; core matching policy is not changed in this audit |
| SEC-01 RELEASE BLOCKER | Actual production database ledger/catalog/TLS/ACL/pool and tested backup/restore are unknown; `database-acceptance.ts` pins target and final catalog | Current authorized preflight and isolated restore rehearsal before migration/cutover |
| SEC-02 RELEASE BLOCKER | Current deployed provider identities, signed financial deliveries and scheduler behavior are not attested by local mocks | Execute the scoped provider/run-time acceptance plan before financial activation |
| SEC-03 REQUIRED BEFORE PUBLIC LAUNCH | `next.config.ts` retains script/style `unsafe-inline`; base/object/frame/script-attribute restrictions help but do not establish nonce-only CSP | Owner/security review must explicitly accept the residual risk or authorize separately tested rendering/CSP hardening; not silently accepted here |
| SEC-04 REQUIRED BEFORE PUBLIC LAUNCH | `BookingService.confirmationToken` derives a reusable historical bearer capability; 180-day cookie lifetime is not token expiry/revocation | Approve receipt access/revocation/incident policy or authorize a compatible implementation; protect links and historical key rotation. Do not call it universally expiring |
| SEC-05 REQUIRED BEFORE PUBLIC LAUNCH | Contact/address obfuscation and text inside images cannot be comprehensively screened automatically | Assign moderation workflow, escalation and response ownership; no unsupported screening promise |
| SEC-06 REQUIRED BEFORE PUBLIC LAUNCH | Legal/privacy/cancellation/tax copy is expressly draft; some historical runbooks describe retired workflows | Approve accurate public disclosures and use this current runbook; do not deploy historical templates blindly |
| SEC-07 REQUIRED BEFORE PUBLIC LAUNCH | Retention/media cleanup has eligibility functions but no approved destructive schedule or supported worker execution mode | Approve retention/redaction/hold policy and separately implement/authorize a bounded path; do not reactivate `full` |
| SEC-08 REQUIRED BEFORE PUBLIC LAUNCH | Administrator role is verified-email allowlist authorization, without a newly added MFA/dual-approval system | Explicitly review least-privilege allowlist, account recovery, credential custody, consequential-action audit and operational ownership; no new MFA claim |
| SEC-09 ACCEPTABLE DOCUMENTED LIMITATION - subject to owner review | Anonymous host-only browser identity can be reset; unverified contacts cannot establish identity or permanent platform denial | Keep scoped blocks, replay/rate/Turnstile protections; acknowledge evasion and shared-IP trade-offs |
| SEC-10 ACCEPTABLE DOCUMENTED LIMITATION - subject to owner review | Geolocation/ZIP radius and displayed availability are preliminary; no slot is reserved until an atomic hold | Preserve final exact-address/scheduling checks and clear labels |
| SEC-11 ACCEPTABLE DOCUMENTED LIMITATION - subject to owner review | Email/provider acceptance and tagged Web Push are not exactly-once inbox/device guarantees | Durable dashboard authoritative; monitor terminal failures and bounded retries |
| SEC-12 ACCEPTABLE DOCUMENTED LIMITATION - subject to owner review | Provider history pagination caps 1,000 refund/dispute objects; balance detail budget 12 can leave net unknown | Fail closed/manual review for exceeded history; never invent costs/net or blindly refund |
| SEC-13 POST-LAUNCH IMPROVEMENT | Static health response still labels stage `foundation`; `/api/ready` validates configuration and a bounded DB read, not actual provider health | Monitor both plus authenticated acceptance/queues; do not use liveness as readiness evidence |
| SEC-15 REQUIRED BEFORE PUBLIC LAUNCH | `lib/core/security.ts:21` uses scrypt N=32768/r=8/p=1, below the currently listed OWASP scrypt profiles | Review/benchmark and remediate with version-compatible credential verification; preserve ownership and approved password semantics. No hash compromise or login bypass is claimed |
| SEC-14 POST-LAUNCH IMPROVEMENT | Production concurrency/latency/error SLOs and alert thresholds not measured here | Establish staging/production baselines under later authorization; local synthetic numbers are not capacity claims |

Authentication: bounded scrypt, ownership-bound reissued verification tokens, stale-token invalidation, verified-account credential preservation, recovery/session revocation and enumeration protections remain tested. Worker/admin mutations use server-side session/owner checks; consequential admin actions preserve evidence. CSRF requires exact origin and cookie/header equality. Customer IDs are separate host-only signed HttpOnly cookies; no shared parent-domain worker session is introduced. Quote/media/review access checks scope and expiry independently. Review requires a paid completed appointment and one-time short-lived submission capability; workers cannot edit/delete genuine reviews.

Public projections strip precise coordinates/private addresses/contacts. Quote job details/photos remain protected and contact release requires confirmed payment. APIs set private no-store/no-referrer; proxy verifies ingress/host and routes raw APIs without body reconstruction. Uploads check content signatures/MIME/size, cap decoding concurrency/pixels and re-encode; no arbitrary HTML/scripts/layouts are accepted. Database advisory locks/serializable retries, SQL constraints, native role controls and financial fences remain authoritative; a JavaScript network guard is not assumed to intercept Prisma's native engine.

Dependency audits are point-in-time findings, not proof of future safety. No uncontrolled dependency update, new suppression, Prisma schema change or authentication policy change is introduced here. No finding marked acceptable is deemed accepted by the owner merely because it appears in this table.

## Legal and operational decision register

These are decisions for the owner and qualified advisers, not legal conclusions. All draft disclosures must match the approved implementation at launch. Earlier reports remain historical evidence; for example, old deployment/provider reports mention seven event subscriptions, custom-domain projects or combined cleanup workers that this runbook does not authorize.

| Decision | Current implementation/evidence | Required decision / owner |
| --- | --- | --- |
| Tax on JobFray's booking fee | Exactly 300 cents, no tax collection implemented; liability/after-tax proceeds unknown | Qualified tax/provider review of nexus, taxable service, collection/remittance and disclosures before financial activation; do not assume exemption |
| Terms of service | `app/terms/page.tsx` expressly draft/not legally reviewed | Legal approval of facilitation role, independent worker obligations, limitations and enforceable policies |
| Privacy/provider disclosures | Customer contacts, addresses/photos, browser IDs, push subscriptions; private fields protected; provider processing exists | Approve purposes, lawful notices, provider agreements, support/access/deletion workflow and actual retention. Review Geocodio's input handling rather than assuming anonymous addresses |
| Cancellation/refunds | Customer cancellation nonrefundable by default subject to law; worker cancellation and verified no-show refund recorded JF fee | Approve applicable-law exceptions, evidence requirements, deadlines, external-refund operational review and accurate notice before payment |
| Rescheduling | Worker controls; server checks capacity; records worker-attested customer agreement; no extra fee | Approve agreement evidence/support escalation; do not call this verified customer identity |
| Retention/deletion | Eligibility and bounded dry-run exist; no destructive scheduler authorized | Approve table below, legal holds, redaction design, deletion evidence and execution authority |
| Financial/audit records | Immutable snapshots/events/refunds/history and observations preserved | Set legally appropriate retention/hold policy; no deletion period invented |
| Review moderation | One paid completed-booking review; worker cannot alter; admin hide/restore with evidence | Moderation criteria, appeals, response deadlines, fairness, abuse escalation; no paid removal |
| Public text/images | Deterministic obvious-contact filtering/re-encoding, no comprehensive image OCR | Assign manual review, impersonation/trademark complaints and obfuscation/contact-image escalation |
| Licensing/insurance | Independent self-reported Yes/No/Not applicable declarations with timestamps | Approve qualification wording, fraudulent-claim review; Not applicable is not a legal exemption |
| Abuse reports/blocks | Scoped browser blocks, reports, audit; no automatic global suspension from one report | Assign triage, evidence access, harassment escalation and reset/evasion limitations |
| Disputes | Durable amount/status/deadline/adjustment facts; no automatic evidence submission | Named response owner, deadline monitoring, provider restrictions and approved evidence handling |
| Security exceptions | CSP inline allowances and reusable historical receipt capabilities | Explicit risk acceptance or separately authorized implementation; not accepted by this report |
| Physical-device/accessibility acceptance | Chromium responsive/axe tests; no physical Android/iOS evidence supplied | Owner completes checklist and records device/OS/browser results; remediation if blocking |

### Exact proposed retention schedule for review

| Category | Existing operational lifetime (not legal approval) | Proposed review/redaction/deletion policy | Preservation/hold boundary |
| --- | --- | --- | --- |
| Anonymous browser cookie | 90 days; host-only signed HttpOnly; no contact fields | Retain 90-day operational maximum, reassess necessity | Hash records are not automatically deleted when a browser cookie expires |
| Per-worker blocks | Active until 90-day expiry | Review/purge expired matching data under approved bounded cleanup | Preserve minimal block-action audit; cannot cancel paid appointments or refund rights |
| Abuse reports | Current availability/cleanup eligibility 180 days | Review 180 days after resolution; align implementation before treating this as a deletion rule | Open harassment/fraud/security/legal hold overrides; current code expiry is not guaranteed erasure |
| Rolling rate records | Booking/failure windows 15 minutes; quote windows 24 hours; challenge replay record 10 minutes | Delete only expired records through reviewed bounded cleanup | Store keyed signals, not raw token/contact values; no destructive job activated |
| Expired/declined free quote private details/contacts | Unanswered seven days; response valid seven days from response; records retained | Review personal-data redaction **30 days after closure** | Exclude converted bookings, active complaints/disputes/legal holds; preserve approved audit/financial terms |
| Free quote access capability | Database expiry seven days beyond current quote expiry; capability hash, request scope | Retain operational expiry, approve cleanup and receipt/revocation distinction | Terminal/converted record access is not a new booking entitlement |
| Quote photos | Unsubmitted 24 hours; free submitted photos follow current quote expiry (response extends it); confirmed historical/booking photos 180 days | Review with parent quote; validate any 180-day need and earlier minimization | Owned asset only; no blind cleanup of converted/held evidence; expiry is eligibility, not confirmed provider deletion |
| Unreferenced business images/orphan uploads | Unreferenced image 24 hours; timed-out upload orphan cleanup after one hour | Approve bounded scoped deletion and audit | Protect draft/published/service references and provider ownership |
| Sent notification bodies | Existing cleanup can redact after 24 hours | Retain **24-hour** redaction proposal after confirmed provider acceptance, subject to incident/retry needs | No schedule is implicitly authorized; preserve delivery/idempotency evidence |
| Failed notification bodies | Terminal failure retained | Review/redact **seven days** after resolved failure | Do not retry required content after redaction; unresolved security/legal needs hold |
| Final notification metadata | No approved automatic deletion period | Review **90 days** after final disposition | Preserve unresolved financial/security/provider obligations |
| Auth tokens/sessions | Verification 60 minutes; reset 20 minutes; request capability 60 minutes; review capability 30 minutes; worker session seven days | Delete expired/used records under existing bounded eligibility after approval | Revoke compromised sessions separately; no shared global cleanup bypass |
| Booking receipt capability | 180-day browser cookie; signed historical token itself has no universal expiry | **Decision required; no new token-expiry period proposed as approved** | Preserve legitimate historical receipt/refund access and key-version recovery |
| Customer confirmed booking contacts | No approved deletion window | Decision required after operational/legal obligations resolved | No proposed fixed legal period; keep access restricted and preserve booking facts |
| Reviews and moderation | Original review/decision evidence immutable; public visibility moderated | No automatic deletion period established | Booking eligibility proof, appeal, legal/security evidence |
| Snapshots, payments, refunds, disputes, accepted quotes, appointment/audit history | Preserved; no destructive retention | No fixed period asserted; legal/accounting schedule required | Financial integrity and lawful holds; never sweep into personal-data cleanup |

A proposal to expire a record is not a claim it is erased in production. Destructive retention remains disabled; the current dry-run returns bounded candidate IDs and explicitly reports no deletion execution capability. Customer contact redaction must be designed around immutable financial/accepted-quote evidence rather than editing historical snapshots indiscriminately.

## Performance and operational readiness

Discovery uses relational directory projections, geographic/text indexes, bounded candidates, deterministic distance/keyset pagination and batched scheduling/review projection. Native synthetic scale tests cover 100, 1,000 and 10,000 businesses with two services each and dispersed locations. Existing Assignment 11 medians were 143.17 / 161.91 / 406.97 ms, four application SQL data requests and roughly 13 KB DTOs; these are **historical local measurements**, not production capacity. Fresh measurements from this audit are recorded in validation evidence below. Three warm samples, unoccupied fixture calendars and local loopback connections do not establish p95 latency, cold start or internet concurrency.

| Area | Verified design/limit | Operational acceptance still required |
| --- | --- | --- |
| Appointment contention | Serializable transactions; sorted tenant/resource locks; atomic holds; native competing request tests | Runtime contention with production two-connection pool and observed provider latency |
| DB connection management | One shared Prisma runtime client, strict URL pool 2/pool timeout 10/connect timeout 10; app role limit 2 accepted independently | Total process/instance pool budget, rolling deploy overlap and real role permissions; disposable suite pool 4 is not a production pool-capacity test |
| Transaction recovery | Up to eight serialization/deadlock/exact pre-start acquisition retries, five-second acquisition wait, 15-second transaction timeout | Monitor exhaustion; never replay expired/uncertain external side effects |
| Scheduled financial work | One durable 15-minute run lease; bounded five-item provider/refund/notification batches; at most 100 expired holds; observation jobs and cursor bounded | Minute cadence is not guaranteed 5/min throughput; provider round-trips/leases/retry backoff can reduce it |
| Notification queues | Eight automatic attempts, capped backoff, terminal state and at most 3 authorized manual retries; stale lease fencing | Queue age, oldest pending/terminal counts and real delivery; no unlimited retry or exactly-once claim |
| Provider transport | Eight-second per-request abort, error sanitization, 2 MB JSON response bound; no redirects | Combined paginated calls can exceed one scheduler interval; monitor run duration and recovery |
| Financial accounting | Paginated observations, 1,000-object history limit, 12 extra balance lookups, explicit unknowns | Oversized histories/manual provider reconciliation; no complete payout/tax ledger |
| Image processing | at most 5 MB image, 24 million input pixels, two concurrent decoders, max 1920 dimensions, WebP/metadata removal | Actual host memory/CPU/load and provider timeout behavior; no image-content screening claim |
| Rate persistence | Atomic advisory-lock rolling records, keyed contact/browser/IP signals and bot-token replay digests | Expired-record cleanup schedule and real shared-IP/evasion monitoring |
| Health/readiness | `/api/health` static liveness; `/api/ready` config/gates + bounded DB read; authorized `/api/acceptance` DB/TLS/catalog/ACL verification | Health does not prove readiness; readiness does not prove fresh real-provider interoperability |
| Visibility | Sanitized errors/reference IDs, durable operation/outbox failures, financial attention/admin pages and cron results | Named alert owner, thresholds, incident procedure and protected log retention |

No uncontrolled load test, external provider request or production query is part of these measurements. Sustained queue/connection headroom must be measured under separately approved staging/production conditions.

## Physical Android/iOS acceptance checklist

Use dedicated authorized test records and staging/mock Checkout until a separate live-payment budget is explicitly authorized. Record device model, OS version, browser/version, PWA versus tab, screen orientation and network. On iOS, separately test Safari tab and supported installed Home Screen app; on Android, test a supported Chromium browser and installed app.

| Check | Expected result |
| --- | --- |
| Worker register/verify/sign-in | Appropriate keyboard/labels, no card request, email ownership required only for worker account, correct secure-link destination |
| Resume six-step onboarding | Back/Continue and saved progress work after closing/signing out; private/public fields clear; no retired commerce choices |
| Website designer | Three color reels, three button styles/five lettering options, readable mobile preview, autosave/error state and no overflow |
| Publish/subdomain/share | Name validation/collision feedback, immutable published subdomain, canonical website, copy/native share correct |
| Public website/discovery | Responsive services/prices/ranges/self-reported labels; ZIP fallback and optional geolocation; no private contacts/coordinates |
| Free quote submit | Up to three protected photos, managed challenge if needed, explicit free submission, no Stripe activity |
| Worker quote response | Private job details, structured-only fields and preview, no pre-booking customer contacts |
| Customer email link | Correct quote, expiry/decline behavior, no login/verification requirement; link is private and request scoped |
| Appointment booking | 14-day local calendar, fulfillment/location checks, separate $3 review, no worker service charge; no repeated charge on retry |
| Confirmation/lifecycle | Screenshot-friendly details, paid-only contact disclosure, calendar export, documented reschedule, cancellation/no-show policy |
| Completion/review | Eligible completed paid booking only; one 1-5-star review; worker cannot edit/delete |
| Dashboard/PWA navigation | Six main sections, large touch targets, session expiry clears private views, safe return from installed app |
| Install | Manual control only on canonical landing, `/dashboard`, `/admin`; no auto dialog/native prompt; standalone hides invitation; iOS instructions accurate |
| Push | Explicit permission/enrollment, denied/unsupported guidance, one authorized test actually arrives and opens dashboard; no private lock-screen payload |
| QR scan/native share | Camera scan and shared link resolve to exact canonical business; no external booking/custom domain |
| Offline/update/logout | Clear network warning; no offline mutation queue or stale private/financial cache; updated app and logout preserve boundaries |

Failure report: record checklist item, expected/actual behavior, timestamp/time zone, sanitized reference ID, device/OS/browser/network and a redacted screenshot. Never attach tokens, complete private receipt URLs, customer contacts or provider credentials. Block release for payment/privacy/auth failures; do not repeat payment to diagnose. Reproduce safely in local/staging and assign an owner. **No physical-device acceptance is claimed by this report.**

## Production activation and recovery sequence - preparation only

1. Review this report, uncommitted harness corrections and final evidence. Resolve blockers and approve security/policy decisions. Create a separately reviewed final release commit; no remote integration/deployment is authorized here.
2. Re-establish actual production identity: exact JobFray Render service/repository/current commit/branch, Auto-Deploy and runtime; exact Cloudflare zone/Worker/routing; dedicated database/account/provider identities. Compare remote ancestry and current deployed obligations. Preserve RF/RFL and unrelated settings. Historical reports do not replace this check.
3. Establish recoverable backup/restore and migration preflight, then separately authorize the migration runbook. Preserve pending/active URLs until runtime acceptance and explicit cutover. No automatic schema reversal.
4. Deploy the reviewed exact commit under maintenance with customer Checkout/indexing still restricted; preserve Auto-Deploy/configuration and avoid duplicate deployment. Verify live commit, startup/logs, health, ready semantics, strict database acceptance and real trusted ingress/origin-bypass behavior.
5. Execute approved nonfinancial/provider/physical-device acceptance. Verify raw signed event ingestion during maintenance. Configure one authenticated scheduler with explicit accepted mode; demonstrate actual completion/recovery and independent refund authority under its separately approved gate. Do not sweep retention/media records through financial mode.
6. Resolve tax/disclosure requirements and execute a separately authorized controlled payment/refund acceptance if required. Do not reuse an old $2 canary as proof of this $3 implementation, or initiate an extra charge merely to inspect settlement. Preserve all original financial records and restricted test access.
7. Only after explicit public-release approval, coordinate provider/refund/quote/Checkout gates and maintenance routing. Verify each actual saved setting/deployed artifact, live HTTPS/canonical behavior and queue health. Enable indexing only through separate approval after private/synthetic exclusions and robots/sitemap validation. Never flip all flags because a local build passed.
8. Monitor actual event/refund/dispute/notification failure counts, queue age, scheduler completions and connection headroom. Assign response coverage and review rollback triggers.

Containment/rollback: restore public maintenance first and prevent new Checkout/indexing, while preserving signed webhook ingestion and independently authorized processing of existing obligations. Do not indiscriminately disable reconciliation or create compensating refunds. Roll back only to a known reviewed compatible application commit; record the real deployment rollback ID during future preflight. This audit has not verified any current production rollback deployment. New document kinds/outbox FAILED state make blind rollback unsafe. Retain additive migrations and immutable evidence. For corruption, stop new writes, preserve provider events, restore to a distinct verified target, reconcile activity after the recovery point and approve cutover. Escalate unknown outcomes rather than editing history or resetting attempt counters.

## Final validation and outstanding blockers

Results and exact corrective-file inventory are appended after the serial acceptance sweep completes. No live interoperability or production readiness is inferred from these local checks.

### Metadata and documentation observations

`app/layout.tsx` defaults to noindex; explicit public metadata uses the indexing gate, while quote/confirmation pages explicitly remain noindex and private APIs are no-store. `app/robots.ts` exists; there is **no current `app/sitemap.ts` implementation**. Sitemap creation is not added or made a release blocker here. Verify actual rebuilt robots/public metadata after separately authorized indexing changes; static build artifacts must not be assumed to adopt a flag change without rebuild. Footer privacy information is the existing `/terms#privacy` section, not an invented separate privacy page.

Historical `PRODUCTION_SETUP.md`, `render.example.yaml`, Phase 6B and older financial reports retain evidence/templates for previous stages. They are not executable approval: the Render example uses placeholder/new resources, old documents mention custom domains/combined cleanup or fewer webhook events, and the old initializer is empty-database-only. For this candidate, use the existing JobFray service, the exact 17-event list and explicit modes above. Do not alter historical records to hide these differences.

### Source-reference appendix

- `lib/core/security.ts:67` - `export async function register` boundary.
- `lib/core/security.ts:98` - `export async function login` boundary.
- `lib/core/security.ts:130` - `export async function ownerScope` boundary.
- `lib/domain/password.ts:1` - `PASSWORD_MIN_LENGTH` boundary.
- `lib/core/onboarding.ts:41` - `prepareOnboarding` boundary.
- `lib/domain/service-catalog.ts:4` - `servicePrice` boundary.
- `lib/core/business.ts:100` - `saveOffering` boundary.
- `lib/domain/website.ts:6` - `availableSlug` boundary.
- `proxy.ts:7` - `export function proxy` boundary.
- `lib/core/quotes.ts:26` - `async submit` boundary.
- `lib/core/quotes.ts:38` - `async respond` boundary.
- `lib/core/quotes.ts:43` - `async convert` boundary.
- `lib/core/booking.ts:74` - `async checkout` boundary.
- `lib/core/booking.ts:270` - `acceptVerifiedPayment` boundary.
- `lib/core/booking.ts:59` - `confirmationToken` boundary.
- `lib/core/appointments.ts:21` - `async worker` boundary.
- `lib/core/reviews.ts:15` - `async submit` boundary.
- `lib/core/request-capability.ts:6` - `createRequestCapability` boundary.
- `lib/core/customer-identity.ts:10` - `customerCookieOptions` boundary.
- `lib/core/abuse.ts:30` - `async challenge` boundary.
- `lib/core/http.ts:43` - `export function csrf` boundary.
- `lib/core/ingress.ts:6` - `requireTrustedIngress` boundary.
- `lib/domain/fee-policy.ts:5` - `BOOKING_FEE_POLICY` boundary.
- `lib/integrations/stripe.ts:16` - `STRIPE_API_VERSION` boundary.
- `lib/core/financial-reconciliation.ts:6` - `FINANCIAL_EVENTS` boundary.
- `lib/core/payment-operations.ts:47` - `async run` boundary.
- `lib/core/financial-worker.ts:10` - `export async function financialWorker` boundary.
- `lib/core/operational-admin.ts:7` - `financialReport` boundary.
- `lib/core/operational-admin.ts:11` - `retentionPlan` boundary.
- `lib/integrations/notifications.ts:11` - `export class` boundary.
- `lib/core/media.ts:10` - `uploadImage` boundary.
- `lib/core/database-acceptance.ts:8` - `verifiedDatabaseURL` boundary.
- `app/api/ready/route.ts:5` - `export async function GET` boundary.
- `next.config.ts:16` - `Content-Security-Policy` boundary.
- `app/terms/page.tsx:4` - `TermsPage` boundary.

### Fresh discovery measurements - this audit

| Businesses / services | Three lookup samples (ms) | Median (ms) | SQL requests | Public DTO bytes |
| --- | --- | --- | --- | --- |
| 100 / 200 | 130.98, 126.93, 123.49 | 126.93 | 5, 5, 5 | 14,355 |
| 1,000 / 2,000 | 149.76, 147.47, 146.98 | 147.47 | 5, 5, 5 | 14,239 |
| 10,000 / 20,000 | 211.22, 200.04, 203.44 | 203.44 | 5, 5, 5 | 14,102 |

The extra bounded query versus the older four-query measurement is the later verified-review summary projection. Five requests at each population is not a per-business query pattern. Current measurement includes that genuine-review projection and current scheduling logic; fixture calendars are otherwise unoccupied. See `artifacts/discovery-11/performance.json` and query plans; copied sanitized release evidence is under `artifacts/release-15a/`.

### Audit corrections and preserved scope

1. `scripts/flat-fee-postgres.mjs`, `scripts/service-catalog-postgres.mjs`, `scripts/worker-onboarding-postgres.mjs`: map the new shared `financial-provider-fixture` import into generated disposable tests. The broader sweep exposed `MODULE_NOT_FOUND` before the flat-fee suite could register; the corrected rerun executes all nine original cases. Assertions, DB isolation and financial runtime behavior are unchanged.
2. `scripts/current-http-smoke.mjs`: replace obsolete source-string rewriting with a compatibility import of the complete authoritative `http-smoke.mjs`, which already contains the reviewed current fee/redirect/privacy/security assertions. No authoritative assertion or HTTP newline is changed.
3. `scripts/onboarding-browser.mjs`, `scripts/service-catalog-browser.mjs`, `scripts/customer-abuse-browser.mjs`, `scripts/free-quotes-browser.mjs`, `scripts/appointments-browser.mjs`: update old dashboard navigation names and explicitly expand current details panels. These scripts predated the six-section Assignment 12 dashboard. Onboarding initially completed registration, all customization controls and publication before timing out on the removed Business button; catalog/abuse/quote entries similarly targeted old hidden/renamed controls. The corrected scripts preserve every original privacy, price, service, declaration, structured response, cancellation/refund and lifecycle assertion. No application code, selectors in production, financial policy or test skip is changed.

Native app-role tests enforce SQL integrity and application authorization, not per-tenant PostgreSQL RLS. The shared restricted application role is trusted server infrastructure; server-side owner/capability checks remain essential. The tracked-file credential-pattern scan covers 350 current files, not every historical Git object or arbitrary unknown secret format. No candidate locations were found; actual provider credential validity was not queried.

Android installation: navigate to the canonical platform in a supported browser, use the manual Install App control or supported browser installation menu, launch the installed app and check standalone hiding/navigation. iOS: use Safari's Share > Add to Home Screen, launch the icon, sign in and explicitly request notification permission from the dashboard on a supported device. Neither instruction is evidence of physical installation. Scan a worker QR from another screen and verify the canonical business subdomain; native sharing must use that same address, with copy-link fallback when unsupported.

### Completed native acceptance

| Current native suite | Passing cases | Failures / skips | Isolation / cleanup |
| --- | ---: | --- | --- |
| Flat fee/historical refund | 9 | 0 / 0 after fixture import correction | Fresh owned PG17; removed |
| Service catalog | 11 | 0 / 0 | Fresh owned PG17; removed |
| Onboarding/declarations | 42 | 0 / 0 | Fresh owned PG17; removed |
| Website/subdomains | 10 | 0 / 0 | Fresh owned PG17; removed |
| Customer abuse | 18 | 0 / 0 | Fresh owned PG17; removed |
| Free quotes/conversion | 18 | 0 / 0 | Fresh owned PG17; removed |
| Appointment lifecycle | 17 | 0 / 0 | Fresh owned PG17; removed |
| Discovery/scale | 18 | 0 / 0 | Fresh owned PG17; removed |
| Dashboard/reviews | 14 | 0 / 0 | Fresh owned PG17; removed |
| Financial hardening | 20 | 0 / 0 | Fresh owned PG17; removed |
| **Total native executions** | **177** | **0 / 0 final** | All owned clusters stopped and storage removed |

These rerun domain cases under native persistence and are not 177 additional unique application test definitions. The first serial orchestration returned nonzero for the diagnosed pre-registration flat-fee import failure; its separately logged corrected run passes all nine cases. Catalog/worker generators were also corrected prospectively. No failure was skipped or relabeled as a pass. Every cluster, including the failed initial run, reports verified ownership cleanup.

### SEC-00: reproduced indirect private-location disclosure

Evidence: `artifacts/release-15a/privacy-inference.ts`, `.json` and `.log`. This diagnostic invokes the actual `directoryRow` and `validateDirectoryQuery` contracts against a synthetic published service provider; it is not a new passing product regression or a claim that deployed production was attacked. All 133 calls are in memory, with zero HTTP/provider/database requests. The probe uses only the yes/no presence result to estimate the center; it does not read coordinates from the returned DTO. Existing privacy regressions verify omitted fields and values but do not cover this oracle.

Affected source:
- `app/find/page.tsx:26`: accepts arbitrary finite latitude/longitude from URL input. UI rounding in LocateButton does not constrain direct requests.
- `lib/core/discovery-contract.ts:33`: private point participates in eligibility; mobile radius adds a fixed five-mile preliminary tolerance. That tolerance does not hide a circle's center.
- `lib/core/discovery.ts:16`: indexed SQL independently uses private document coordinates for the equivalent eligibility predicate. Approximate ranking coordinates do not remove this membership signal.

The public rate limit restricts pace but does not eliminate inference over repeated windows. Other private-field redactions remain useful but cannot be treated as sufficient location confidentiality.

Proposed follow-up, **not implemented here**: define a privacy-preserving preliminary discovery rule using only an approved public/coarsened location or service-area projection, retaining exact private-address/radius validation for authorized quote/booking operations. Review whether those narrower eligibility endpoints also create avoidable location oracles. Preserve useful geographic exclusions, deterministic ordering, per-service radii and the clear preliminary/final distinction. Add adversarial multi-point query tests, direct HTTP precision tests and native SQL/projection equivalence tests; measure the privacy/eligibility trade-off before changing policy. Do not merely hide fields again, round displayed distances more, add a client-only constraint or claim an IP limit solves the issue.

### Final browser and HTTP acceptance

| Entry point | Final status | Responsive axe scans |
| --- | --- | ---: |
| `node scripts/onboarding-browser.mjs` | PASS | 28 |
| `node scripts/service-catalog-browser.mjs` | PASS | 20 |
| `node scripts/website-routing-http.mjs` | PASS | HTTP/eligibility checks |
| `node scripts/customer-abuse-browser.mjs` | PASS | 4 |
| `node scripts/free-quotes-browser.mjs` | PASS | 16 |
| `node scripts/appointments-browser.mjs` | PASS | 24 |
| `node scripts/discovery-browser.mjs` | PASS | 20 |
| `node scripts/worker-dashboard-browser.mjs` | PASS | 36 |
| `node scripts/financial-hardening-browser.mjs` | PASS | 16 |
| `node scripts/public-experience-browser.mjs` | PASS | 16 |
| `node scripts/pwa-browser.mjs` | PASS | HTTP/eligibility checks |
| `node scripts/current-http-smoke.mjs` | PASS | HTTP/eligibility checks |
| `node scripts/http-smoke.mjs` | PASS | HTTP/eligibility checks |
| `node scripts/phase3-smoke.mjs` | PASS | HTTP/eligibility checks |

Total **180** responsive WCAG-tagged axe scans at 320/390/768/1280 pixels; zero reported violations/page errors. Chromium PWA manifest/installability/console/overflow checks pass. Four initial stale-selector failures were rerun after test-only navigation corrections; every final entry above passes. Initial logs and orchestration outcomes remain preserved rather than erased. Automated scans are not full accessibility certification, physical-device acceptance or real provider delivery. All browser fixture roots were nonce-owned and removed; original preview records were not used.

### Password work-factor review (SEC-15)

Actual implementation: salted scrypt, N=32768 (2^15), r=8, p=1; at most two concurrent hashing tasks and a bounded queue. The existing approved minimum eight characters/one ASCII capital/one number is unchanged. Current official [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt) lists N=2^15/r=8/**p=3** at this memory level (or its other CPU/memory trade-off profiles). The current p=1 profile is below those listed recommendations. This concerns offline guessing resistance if hashes are obtained; it is not evidence that hashes leaked or authentication can be bypassed.

Before public launch, review and benchmark a compatible work factor under the actual hosting memory/concurrency budget. Any implementation must version the hash contract or otherwise preserve old verification, ownership-bound registration tokens, recovery, session revocation and enumeration protections; do not simply change verification constants and lock out users. No algorithm/dependency/password-policy change or credential rewrite is made in this audit. The source finding and security review requirement remain open.

### Final validation summary

| Check | Final result | Evidence |
| --- | --- | --- |
| TypeScript | PASS; zero errors | `typecheck-reviewed.log` |
| Full strict ESLint | PASS; zero errors/warnings | `lint-reviewed.log` |
| Complete application regressions | 471 passed, 0 failed/cancelled/skipped | `tests-reviewed.log` |
| Complete PWA regression entry | 38 passed, 0 failed/skipped | `pwa-tests.log`; TS PWA cases also run within the 471 |
| Native PostgreSQL categories | 177 passing executions across 10 categories, zero final failures/skips; 14 migrations and owned cleanup | `database-*.log`, `native-summary.json`, corrected flat-fee log |
| Historical financial preservation | PASS; v2/v3 historical row hashes, catalog/ledger/checksums and SQL guard probes preserved | Native migration seed/verify logs |
| Prisma schema validation | PASS with a non-listening synthetic validation-only URL | `schema.log` |
| Production build | PASS, Next 16.4.6/Node 22.20.0; isolated sandbox config, outbound/database guard | `build.log` |
| Actual local HTTP / route acceptance | All four HTTP entry points pass, including current alias and legacy redirects | Final browser/HTTP table and individual logs |
| Browser journeys / responsive accessibility | All 14 final entry points pass; 180 scans, zero reported axe violations/page errors | `browser-final-summary.json`, original and corrected rerun evidence |
| Chromium PWA eligibility | PASS; no manifest/installability/console/overflow errors; manual prompt/standalone/offline tests pass | PWA browser evidence; no physical-device claim |
| Full dependency audit | 0 info/low/moderate/high/critical findings | `audit-full.json` |
| Production dependency audit | 0 info/low/moderate/high/critical findings | `audit-production.json` |
| Git diff validation | PASS | Final `git diff --check` |
| Credential-pattern review | 350 tracked files; zero candidate locations; new changed files separately scanned | `credential-pattern-scan.json` |
| Adversarial private-location confidentiality | **FAIL / SEC-00 reproduced**; 133 synthetic matcher calls infer a hidden point | `privacy-inference.json`; not covered by existing passing tests |
| Password work-factor assessment | **Open SEC-15 before launch**; below currently listed OWASP scrypt profiles | Actual source and official guidance; no hash rewrite |

The 471 + 38 entries are 509 regression executions in the application/PWA commands. Native persistence cases reuse domain coverage; do not add them as 177 new unique definitions. No application test definition or financial/security behavioral assertion was removed or newly skipped. The obsolete wrapper-only source-rewrite precondition was retired because the alias no longer rewrites source; it executes the full authoritative HTTP suite. Passing regressions do **not** override the newly reproduced confidentiality failure or establish production readiness.

No application runtime source changed during Assignment 15A. The production build therefore corresponds to the checkpoint's runtime sources; later corrections affect test entry points/navigation only. No Prisma schema, migration, dependency/lockfile, worker source or HTTP smoke source change was made after checkpoint. Synthetic browser fixture trees were separate from the existing owner preview data and were removed after verification.

### Exact outstanding release blockers and launch requirements

1. **SEC-00 privacy defect:** remediate the private operating-point discovery oracle, including relational/native parity and adversarial/direct-API tests. Core geography remains unchanged for owner review; do not publicly release this candidate unchanged.
2. **Production database/recovery attestation:** actual current deployed commit, migration prefix/catalog, restricted credentials/TLS/pool/ACL, backup/PITR entitlement and successful isolated restore are unverified. Complete preflight and the migration/recovery runbook under separate authorization.
3. **Actual deployed provider/financial acceptance:** dedicated account/current webhook configuration, signed financial delivery, provider facts/refund/dispute readback, trusted ingress, DNS/TLS, actual scheduler completion and nonfinancial provider behavior remain to be attested. Local mocks and historical reports do not replace them. No new live payment/refund is authorized here.
4. **Security decisions before public launch:** address SEC-15 password work factor; explicitly resolve CSP inline exceptions, long-lived receipt access/revocation and administrator access policy. Document risk decisions rather than silently accepting them.
5. **Legal/operational decisions:** approve own-fee tax handling, draft Terms/privacy/cancellation/refunds, moderation/appeals/dispute ownership and retention/redaction/legal holds. No destructive schedule is approved or activated. Do not claim tax exemption or a legally approved retention duration.
6. **Physical-device acceptance:** complete Android/iOS functional/PWA checks and actual Web Push delivery if offered. Inbox delivery and device arrival remain unverified by headless/mock tests.
7. **Final reviewed release artifact and operational authorization:** review the uncommitted audit/test corrections, create an approved final commit, then re-establish remote ancestry/deployment configuration and rollback availability in a later authorized production assignment. This audit performs no push, deployment, migration/cutover or gate change.

### Exact Assignment 15A changed-file inventory

- `docs/FINAL_ENGINEERING_RELEASE_READINESS.md`
- `scripts/appointments-browser.mjs`
- `scripts/current-http-smoke.mjs`
- `scripts/customer-abuse-browser.mjs`
- `scripts/flat-fee-postgres.mjs`
- `scripts/free-quotes-browser.mjs`
- `scripts/onboarding-browser.mjs`
- `scripts/service-catalog-browser.mjs`
- `scripts/service-catalog-postgres.mjs`
- `scripts/worker-onboarding-postgres.mjs`

The nine existing files are test/acceptance utilities only; the tenth is this consolidated report. No production application behavior was corrected as part of this audit. SEC-00 and SEC-15 are deliberately reported rather than hidden behind new policy changes. Ignored synthetic logs, runner scripts, screenshots and diagnostic artifacts are not staged.

Final branch: `feat/jobfray-rebuild`. HEAD: `f8e7919a4fc2b7e6dbab8e6dd7b20583fea72635`. Nine modified test utilities and one new report remain uncommitted; the index is empty. HTTP smoke retains 169 CRLF lines and normalized equivalence to HEAD. Available storage remains above 13 GiB at final checks, well above the 2 GiB stop threshold. No RF/RFL files, existing application databases, production provider objects/settings, remote Git branches or deployments were modified. Public maintenance, Checkout/indexing and destructive-retention settings were not changed or presumed verified.
