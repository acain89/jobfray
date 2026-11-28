# Customer identification and abuse protection - Assignment 8

## Reviewed checkpoint

Assignment 7 checkpoint: `07b2bb4d9b841b99ddf310e647e972f4b34b2970`
(`feat: finalize website builder and canonical subdomains`). Its exact 26-file
inventory, accepted source hashes, 396 regressions, PostgreSQL/browser evidence,
historical compatibility and credential/artifact safety were reviewed. Only those
files were staged. The known normalized-equivalent HTTP smoke discrepancy stayed
unstaged. Assignment 8 remains uncommitted.

## Anonymous browser architecture

`CustomerIdentity` issues 256-bit random identifiers in versioned HMAC-SHA256
signed cookies with an absolute 90-day expiration. Payload: random ID, expiry and
MAC; no contact information, fingerprint, session authority or private-record ID.
Production uses the existing separate `__Host-jf_request_browser` cookie name,
Secure, HttpOnly, SameSite=Lax, Path=/ and deliberately **no Domain attribute**.
Worker authentication remains a different host-only `__Host-jf_session` cookie.
No customer account, password, email verification or SMS step is added.

Business sites link to the canonical platform for booking. Every business's
customer submission therefore uses the same canonical-host identifier, without
sharing a Domain cookie with worker-controlled business subdomains. Public customer
API operations reject noncanonical hosts in production. Browsing a business site
does not need to read the identifier. This is functional compatibility through
canonical submission routing, not a claim that host-only cookies are sent to all
subdomains. No DNS/Cloudflare configuration change is needed.

Signed-cookie verification precedes request capability issuance/use. Capabilities
remain distinct browser/business-bound secrets, and private confirmations still
require their separate protected capabilities. Identification alone grants no
booking, quote or worker-record read authority. Worker logout preserves the
anonymous identifier. Invalid cookies require refresh/reissue, without touching
worker sessions. A prior unsigned random cookie is adopted only when its hash
already has a still-valid server-issued REQUEST_CAPABILITY record, preserving
in-flight browser binding; arbitrary attacker-selected legacy values are not
accepted. Historical confirmation/refund records and protected links are unchanged.

## Managed Turnstile

The public appointment form explicitly renders the managed widget with action
`booking`, appearance `interaction-only`, automatic background processing and
expiry/error/reset handling. The browser receives only the public site key, never
the secret. No widget loads while production Checkout is disabled. Loopback sandbox
verification uses a separately selected mock verifier; production cannot select it.

Siteverify runs server-side at its fixed HTTPS endpoint, with timeout, redirect
rejection and bounded response validation. Exact expected hostname `jobfray.com`,
action and challenge age (five minutes, with a small future-clock tolerance) are
checked. Missing configuration, invalid/expired tokens and provider failures fail
closed with retry messages. Production test-secret patterns are rejected.

An atomic, keyed local token claim is made before Siteverify. It prevents concurrent
replays across app instances even while Cloudflare's token-reuse state converges.
Claims expire after ten minutes. Failed provider requests retain their claim; the
client must obtain a fresh challenge. An existing idempotent booking replay returns
its original receipt before new-request challenge/block checks, preserving retries.
New bookings recheck blocks in the same tenant transaction as hold/request creation.
Review requests are rate-limited before geographic provider use. Direct API calls
cannot bypass cookie, capability, CSRF, trusted ingress or challenge enforcement.

Official references reviewed November 28, 2026:
- [Server-side validation and token replay convergence](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
- [Explicit rendering and interaction-only appearance](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/)
- [CSP script and frame requirements](https://developers.cloudflare.com/turnstile/reference/content-security-policy/)

CSP adds only the required Cloudflare challenge script/frame origin, preserving
existing restrictions. No live widget, Siteverify request or infrastructure change
is performed during this assignment. Browser widget tests intercept all remote
requests and supply a mock script; they do not prove live Cloudflare interoperability.

## Rate limits and future quote transaction contract

| Signal/window | Default |
| --- | --- |
| New quotes per browser per business / rolling 24 hours | 3 |
| New quotes per browser platform-wide / rolling 24 hours | 10 |
| Outstanding quote per browser per business | 1 |
| Supplemental quote IP / rolling 24 hours | 100 |
| Booking attempts and reviews per browser / rolling 15 minutes, separate buckets | 20 each |
| Booking attempts and reviews per trusted IP / rolling 15 minutes, separate buckets | 100 each |
| Failed bot challenges per browser / rolling 15 minutes | 10 |
| Failed bot challenges per trusted IP / rolling 15 minutes | 50 |

The older 10-checkout-attempts/business/browser/15-minute limiter also remains.
Successful idempotent replays do not count as new bookings. Keyed hashes use
separate purposes for browser, IP, contact, quote payload, cookie and replay data.
Phone/email signals normalize existing contracts but are composite with browser
identity. An unverified contact alone cannot create a durable denial for another
browser. Raw contacts, IPs and tokens are not added to abuse records or logs.

Rolling timestamps reuse `JfRateBucket` JSON with the existing expiry projection;
atomic advisory locks and serializable transactions protect counters. No schema
or migration change is necessary. Quote guards, retry references, blocks and reports
use explicitly validated `ABUSE_*` records in the existing `JfOperation` table,
always DONE. Existing worker queues whitelist their own kinds and ignore these.

Quote submission remains unavailable. Assignment 9 must: verify the signed browser
and canonical/CSRF/ingress boundaries; call `challenge(..., "quote", ...)`; validate
the quote; then call `reserveQuote` in the SAME transaction that inserts the quote,
under `quoteLocks(browser,business,principal)`. The guard checks business publication,
blocks, idempotency/payload binding, outstanding state and all rolling quotas.
Rollback rolls back guard/counter changes too. The quote workflow must separately
authorize private reads and worker response/terminal actions; these internal
transaction helpers are not standalone public endpoints.

These guard states are internal JSON metadata, not changes to historical request or financial-status enums.
PENDING and RESPONDED count as outstanding, at most 48 hours. DECLINED, COMPLETED,
EXPIRED and CANCELLED release the slot. Expiry also releases it without a cleanup
job. Quote retry bindings live for 48 hours. No quote-only payment or paid quote
endpoint is added. The appointment fee stays 300 cents; underlying service
payments, financial snapshots, refunds and release policies are unchanged.

## Worker controls and administration

The existing dashboard gains a compact Customer safety section, without a redesign.
Workers select a confirmed request from their own history to block future browser
requests, report a predefined reason, or unblock. Historical requests without a
browser binding can be reported but cannot be turned into contact-only blocks.
Blocks never cancel appointments, prevent access to confirmations, change refunds
or initiate financial operations. The server validates owner/business/request
scope on every write and private listing; frontend visibility is not authority.

Reasons: SPAM, INAPPROPRIATE, MISLEADING, HARASSMENT and OTHER. Reports hold only an
owned request reference, reason, reporting actor and timestamp. Admin-only report
listing requires a verified session on the configured administrator allowlist.
Reports do not suspend anyone or create platform-wide blocks automatically.
Creation/removal audit actions retain the predefined reason and request reference.

Blocks expire in 90 days; reports in 180 days; quote guards/retry bindings in
48 hours; challenge claims in ten minutes; rolling records within their window
after the last attempt. Logical expiration applies immediately. The existing retention cleanup entry point invokes bounded, kind-whitelisted
cleanup (100 abuse records per pass). Financial and notification-only worker modes
intentionally skip general retention. No scheduler is changed here: arrange an
authorized abuse-retention run before production activation. Logical expiration
is immediate; physical removal occurs in cleanup batches and can lag. Audit references follow existing immutable operational-history retention.
Raw job/contact details remain only in their existing protected records. The draft
privacy notice documents anonymous identification, Turnstile, limits and retention;
legal/privacy review remains a production release requirement.

## Configuration names (no secret values)

Required before production customer submission/Checkout:
- `JOBFRAY_CUSTOMER_ID_KEY` - dedicated, stable across instances; generate at least 32 random bytes. Never reuse worker/session/confirmation or RF/RFL keys.
- `TURNSTILE_SITE_KEY` - public managed widget key, allow only the canonical submission hostname.
- `TURNSTILE_SECRET_KEY` - matching production server-only verification key.

Optional policy names:
- `JOBFRAY_QUOTES_PER_WORKER_24H` (optional limit)
- `JOBFRAY_QUOTES_PLATFORM_24H` (optional limit)
- `JOBFRAY_QUOTES_IP_24H` (optional limit)
- `JOBFRAY_BOOKING_ATTEMPTS_15M` (optional limit)
- `JOBFRAY_BOOKING_IP_15M` (optional limit)
- `JOBFRAY_FAILED_CHALLENGES_15M` (optional limit)
- `JOBFRAY_FAILED_CHALLENGES_IP_15M` (optional limit)

Only `.env.example` and `docs/production.env.example` templates are edited, with
blank secrets and documented defaults. No real environment is changed. Existing
release/Checkout/maintenance/indexing gates stay disabled or otherwise unchanged.
Production Checkout configuration fails closed without these security prerequisites.

## Limitations and release dependencies

Anonymous browser identity is not a verified person. Clearing cookies, new devices,
private browsing, proxies or key rotation can evade/reset identity-based limits or
blocks. Shared devices share an anonymous identity; IP safeguards can temporarily
affect shared networks. Limits are configurable but not an assertion of comprehensive
fraud prevention. Key rotation invalidates browser signatures/matching keys; plan
that operational transition while preserving historical confirmation keys/records.
Never treat phone/email as verified ownership or identity.

Live widget/account configuration, live hostname/action acceptance and physical
mobile challenge behavior require separately authorized provider/deployment testing.
The complete free quote workflow, its private access/response model and actual
submission remain Assignment 9. No new public Checkout, production resource access,
RF/RFL changes, push or deployment is authorized or performed here.

## Exact Assignment 8 file inventory

- `.env.example`
- `app/api/core/route.ts`
- `app/api/media/route.ts`
- `app/terms/page.tsx`
- `components/core/BotCheck.tsx`
- `components/core/CustomerSafety.tsx`
- `components/core/Dashboard.tsx`
- `components/core/RequestForm.tsx`
- `components/core/api.ts`
- `docs/CUSTOMER_ABUSE_PROTECTION.md`
- `docs/production.env.example`
- `lib/core/abuse.ts`
- `lib/core/administration.ts`
- `lib/core/booking.ts`
- `lib/core/configuration.ts`
- `lib/core/customer-identity.ts`
- `lib/core/documents.ts`
- `lib/core/model.ts`
- `lib/core/runtime.ts`
- `lib/integrations/turnstile.ts`
- `next.config.ts`
- `scripts/customer-abuse-browser.mjs`
- `scripts/phase3-smoke.mjs`
- `scripts/worker-onboarding-postgres.mjs`
- `tests/customer-abuse.test.ts`


## Final local acceptance - November 28, 2026

| Check | Exact final result |
| --- | --- |
| TypeScript (`npm run typecheck`, `tsc --noEmit`) | Passed; zero errors |
| Full strict ESLint (`npm run lint`, `eslint . --max-warnings=0`) | Passed; zero errors/warnings |
| Complete Node TS/MJS regressions, including PWA | 414 passed; zero failures, cancellations or skips; existing 396 plus 18 new definitions |
| `node scripts/worker-onboarding-postgres.mjs --abuse` | 18 passed; PostgreSQL 17, all 10 migrations/catalog boundaries accepted, restricted role and nonce/cluster identity verified |
| Prisma schema validation | Passed; no schema/migration changes |
| Production build (`next build --webpack`) | Passed |
| `node scripts/phase3-smoke.mjs` | Passed actual loopback HTTP: signed-cookie persistence/tamper rejection, missing/invalid challenge rejection, scoped worker actions, preserved receipt, mock payment/webhook and quote-payment rejection |
| `node scripts/customer-abuse-browser.mjs` | Passed controls, logout isolation, mock widget and mock HTTPS cookie security; 4 accessibility scans, zero violations/page errors |
| `node scripts/onboarding-browser.mjs` | Passed existing guided flow, preview/autosave/publication/privacy; 28 accessibility scans, zero violations |
| `node scripts/service-catalog-browser.mjs` | Passed catalog/pricing/free-quote rejection/PWA visibility; 20 accessibility scans, zero violations/page errors |
| `git diff --check` | Passed |

Total: 52 responsive WCAG scans at 320, 390, 768 and 1280 pixels, zero violations.
All providers were mocked; the widget script and HTTPS-domain cookie tests were
fulfilled through browser interception. These results do not claim live Turnstile,
real Cloudflare infrastructure or physical-device interoperability.

The 18 new regression definitions cover secure identity/tampering/expiry, separate
worker/private-record authority, exact Turnstile hostname/action/age and provider
failure, concurrent replay claims, direct submission bypass, booking idempotency
and the 300-cent fee, block/unblock and confirmation/history preservation,
cross-business authorization, spoofed phone/email values, reporting/admin scope,
quote concurrency/idempotency/payload binding, exact rolling limits, terminal and
responded states, transaction rollback, retention, bounded failure retries,
configurable defaults (3/10), concurrent independent-instance quotas and reusable
quote-action verification. No unique existing coverage or assertions were removed.

The fresh disposable database was stopped and its owned temporary storage removed.
Final application/component/library/test/Worker/configuration source hashes stayed
unchanged throughout acceptance (`artifacts/abuse-8/source-sha256.json`). Logs are
in `artifacts/abuse-8/`. Intermediate selector/fixture failures were corrected;
the final results above supersede them. The widget wrapper's ARIA grouping was
fixed after the accessibility suite identified a prohibited label on a generic div.

Final Git: `feat/jobfray-rebuild`, HEAD
`07b2bb4d9b841b99ddf310e647e972f4b34b2970`. All 25 Assignment 8 paths are
unstaged/uncommitted (17 modified and 8 new), plus the separately preserved
pre-existing normalized-equivalent HTTP smoke discrepancy. No real credentials,
real environment files or generated artifacts are included. Example environment
templates contain only blank new secret fields and nonsecret policy defaults.
Final free storage: 16.616 GiB; monitored acceptance stayed above 2 GiB.
No production database/Stripe objects, live Cloudflare infrastructure, RF/RFL,
remote branches or deployment/release settings were accessed or modified.
