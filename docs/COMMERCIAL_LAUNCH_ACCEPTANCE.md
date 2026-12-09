# Commercial launch interface and conditional payment activation

Owner request: appointment selection, concise pricing, the approved dashboard arrangement, and conditional production payment activation. No Stripe connection, live charge, live refund, production setting, or production database change was made during this work.

## Release decision

The owner confirmed that the no-collection tax determination covers JobFray's separate $3 booking fee in the launch jurisdictions. This records the owner's determination; it is not an independent tax opinion or verification of registrations. No tax subsystem or tax setting was changed. Legal approval of the published terms, privacy notice, cancellation/refund policy, and required pre-payment consent remains **pending**. Live Checkout must remain disabled until that approval and production provider readiness are established.

## Interface changes

The selection defects had three interface causes: quoted times had pressed state without a visible selected style; direct times navigated immediately instead of retaining a choice; and downstream slot restoration ran only for single-method services, omitting combined services with an already-selected method. No appointment engine or payment authorization change was needed.

- Direct and quote appointment panels retain one selected time and show a charcoal outline. Changing the date or fulfillment clears the previous selection. Remaining-capacity refreshes still determine whether the selected time can continue.
- Direct selection now precedes navigation to the existing booking form. It does not create a hold, request, payment, or appointment. The combined-fulfillment booking form restores the selected time using its already-selected method.
- Concise quote terms are explicitly enabled only in the customer quote page and appointment panel; worker job/quote displays, worker response previews, and existing confirmation displays retain their original wording. Quote authorization, authoritative quoted prices, estimate reasons, labor/materials designations, customer information, protected cross-domain transfer, and admission checks remain unchanged. The selected appointment uses a readable business-local date and the server's timezone-labelled time.
- Continue is available only when Checkout is enabled, the selected time still has capacity, and an accepted quote is present when required. Preview controls remain non-mutating.
- Dashboard: Sign out at upper right; business name and publication status retained; full-width View My Website; two-column navigation in the approved order; centered Account / Password. Upcoming Jobs remains below navigation.
- Notifications was a settings panel for email destination, push preferences, device permission, and subscriptions. Those original controls now live in Business Settings. Notification processing, subscriptions, and historical records were not removed.

## Existing release gates and reasons

| Gate or contract | Purpose and required evidence |
| --- | --- |
| `JOBFRAY_DATABASE_ENABLED=1`, `JOBFRAY_RELEASE_DB_VERIFIED=1` | Verified durable persistence and protected historical records. Keep the existing verified database URL, TLS, and connection budget. |
| `JOBFRAY_PRODUCTION_PROVIDERS=1`, `JOBFRAY_PROVIDER_ENV=production` | Select production adapters with explicit live-key mode and canonical HTTPS origin; local sandbox cannot be combined with production persistence. |
| `JOBFRAY_PROVIDER_OPERATIONS_ENABLED=1`, `JOBFRAY_RELEASE_PROVIDERS_VERIFIED=1` | Permit provider work only after actual operational evidence. Passing mocked tests does not establish these facts. |
| `JOBFRAY_CHECKOUT_ENABLED=1` | Separately opens new paid bookings; depends on provider gates. Must remain `0` while legal approval is pending. |
| Customer identity key and production Turnstile keys | Required for Checkout and free quotes, independently of payment readiness. Preserve hostname, action, expiry, replay, CSRF, and abuse checks. |
| `JOBFRAY_WORKER_MODE=financial` with edge `SCHEDULER_MODE=financial` | Run durable payment reconciliation and notifications; an authenticated read-only worker does not execute them. Scheduler must be enabled and successfully invoking the deployed application. |
| `JOBFRAY_REFUND_PROCESSING_ENABLED` | Independent authorization to execute eligible recorded refunds. Requires financial worker and verified provider gates. Do not enable against an unreviewed production refund queue. |
| Legal and fee-tax approval | Existing commercial release requirements, not automatically proven by environment flags. Legal approval remains outstanding; fee-tax determination was supplied by the owner. |
| Acceptance and indexing flags | Operator acceptance and public indexing have separate purposes. Neither is authorization to activate payments. Preserve current settings. |

## Payment implementation findings

New bookings collect exactly **300 USD cents**, exclusively for JobFray's fee. Worker service prices are not collected. Historical 200/300/400/500-cent policies remain readable and unchanged. No Connect, subscription, commission, or service-payment route was introduced.

The existing Stripe adapter uses API version `2026-11-18.endive`, card-only Checkout, disabled automatic tax, disabled adaptive pricing and promotions, and strict recorded-total verification. It cannot safely collect an added tax amount without a separately authorized change to payment snapshots and reconciliation. Account identity, live/test mode, currency, routed funds, and payment metadata are checked; account capability readiness still requires actual production verification. Configuration validity and `/api/ready` do not prove that the Stripe account can accept payments.

Current pre-payment presentation includes the direct booking cancellation/refund notice and Terms link, fee-help access in both booking paths, explicit continuation actions, and the recorded policy disclosure in Stripe's submit text. The adapter does not request Stripe's `consent_collection[terms_of_service]` checkbox, and these booking forms do not separately capture a Terms-acceptance checkbox. Pending legal review must determine whether that existing consent presentation is sufficient or specify an approved additional requirement before activation. No consent requirement was assumed away or silently added.

Existing protections include durable idempotency, business-wide capacity allocation, expiring holds, payment-event receipts, signed raw-body webhooks with a five-minute timestamp window, provider status reconciliation, failed-payment recovery, and late-success remediation/refund processing. Existing financial tests exercise these contracts with isolated transports; they do not prove live provider acceptance or email delivery.

## Ordered manual deployment and activation instructions

1. **Deploy the validated interface commit with Checkout off.** In Render, select the existing JobFray web service, confirm Auto-Deploy remains disabled, and choose **Manual Deploy > Deploy a specific commit**. Paste the exact commit returned with this report and click **Deploy Commit**. [Render manual deployment instructions](https://render.com/docs/deploys). Leave `JOBFRAY_CHECKOUT_ENABLED=0`. Do not reset the database, run migrations, alter connection limits, or modify RF/RFL. This change needs no migration.
2. Verify the deployed commit in Render Events, successful build/start, health/readiness, discovery, Bob's Burgers, quote submission/response/email, and the new interface. Preserve the current effective Prisma pool of one and the existing role limit; no connection-budget settings are changed by this release.
3. Obtain final legal approval of the current terms, privacy notice, cancellation/refund policy, and affirmative pre-payment consent. Retain the owner's fee-tax determination with launch records and confirm its covered jurisdictions. If tax collection becomes required, stop; do not merely enable Stripe automatic tax against the fixed-total verifier.
4. **Owner-operated Stripe checks only:** open the intended production account's Dashboard in live mode. Privately compare its account ID with Render's existing `STRIPE_ACCOUNT_ID`; verify the business identity and that payments are enabled with no blocking requirements. Verify the existing `STRIPE_SECRET_KEY` is a live key for that account with the required Checkout, payment-status, reconciliation, and authorized refund permissions. Do not paste or print secrets. No Stripe account connection was made by the agent.
5. In that account's webhook destination settings, verify `https://jobfray.com/api/stripe/webhook`, API version `2026-11-18.endive`, live-mode delivery, the event subscriptions below, and matching endpoint signing secret in Render's `STRIPE_WEBHOOK_SECRETS` (comma-separated only when intentionally rotating). Preserve the original raw request body through the edge. Do not use a CLI or test-mode signing secret. Review delivery results without manufacturing a live charge.
6. In Render **Environment**, privately verify existing provider values: `JOBFRAY_PUBLIC_ORIGIN=https://jobfray.com`, `JOBFRAY_BASE_HOST=jobfray.com`, `JOBFRAY_PROVIDER_ENV=production`, `STRIPE_ACCOUNT_ID`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRETS`, and `STRIPE_INTEGRATION_IDENTIFIER`. Preserve working email, geocoding, media, Turnstile, VAPID, confirmation, customer-identity, edge, worker, and database secrets. Keep sandbox/local-test disabled. Set release verification flags only after their underlying evidence is actually satisfied, not as a workaround.
7. Before opening Checkout, verify the existing scheduler and financial worker. Render must use `JOBFRAY_WORKER_MODE=financial`; the existing Cloudflare worker must have `SCHEDULER_ENABLED=1`, `SCHEDULER_MODE=financial`, the existing approved Cron Trigger, and the matching private worker/edge secrets. Deploy the Render mode first, then the matching scheduler mode, and verify an accepted scheduled execution with the deployed commit. Inspect pending financial/refund operations before authorizing execution; changing to financial mode can process existing queued work. Do not enable refund execution or process a pending live refund without owner authorization. Establish the approved operator recovery procedure and refund-processing readiness before commercial activation.
8. **Only after steps 1–7 and legal approval:** in Render Environment set `JOBFRAY_CHECKOUT_ENABLED=1`, choose **Save and deploy** to apply it to the already validated build, and confirm that the resulting deployment uses the same commit. **Save only** does not activate the changed value; **Restart service** reuses the previously deployed environment. [Render environment-variable instructions](https://render.com/docs/configure-environment-variables). Existing required DB/provider flags must remain truthful and enabled. No Stripe configuration was changed by this implementation. This is a conditional instruction, not a report that activation occurred.
9. The owner personally performs the first authorized live $3 test. Verify the displayed service/quote price is separate, the Stripe total is exactly $3, and the selected appointment is correct. After payment, verify signed webhook acceptance, one confirmed booking, one worker dashboard entry, actual capacity reduction, financial reconciliation, and customer/worker notification delivery. Check both direct and accepted-quote journeys. Do not retry a charged payment blindly or independently initiate a live refund.
10. If acceptance fails, set only `JOBFRAY_CHECKOUT_ENABLED=0` to stop new checkouts. Keep webhook handling and authorized reconciliation running for existing payments and holds. Review the recorded payment and recovery outcome before any refund or second charge. Do not erase records or disable processing needed to resolve already-paid transactions.

Required existing webhook events:

```text
checkout.session.completed
checkout.session.async_payment_succeeded
checkout.session.async_payment_failed
checkout.session.expired
payment_intent.payment_failed
payment_intent.succeeded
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

## Validation and scope audit

Local browser screenshots are synthetic fixtures, not production acceptance evidence. No schema, migration, financial engine, email template, scheduling engine, worker-processing, tenant-isolation, or geographic-privacy change is required for these interface corrections. No production access, live transaction, or RF/RFL modification is part of the implementation.

Payment lifecycle coverage uses existing local mock transports and disposable PostgreSQL, not a connected Stripe account:

| Scenario | Existing coverage and acceptance boundary |
| --- | --- |
| Direct and quoted success | Core booking tests, quote conversion tests, HTTP application smoke, and isolated browser confirmation. |
| Decline/failure and later recovery | Financial-hardening tests verify failed events never confirm and later authoritative success recovers through the same engine. |
| Abandoned/expired Checkout | Quote hold retry and ambiguous/paid-session tests; core expiration tests release capacity and protect previously payable sessions. |
| Duplicate submissions/webhooks and delayed events | Core idempotency/replay tests, quote revisits, event receipts, and out-of-order financial-event tests. |
| Competing customers and unavailable appointments | Concurrent shared-capacity and whole-duration hold tests in application and PostgreSQL suites. Selection itself allocates no capacity. |
| Success after hold expiry | Existing delayed-success tests require remediation rather than silently creating an invalid appointment. |
| Expired, declined, superseded, or already-converted quotes | Quote authorization and lifecycle tests, including protected tenant/service binding. |
| Confirmation, worker feed, and capacity | Core/quote confirmation and appointment tests; browser revisits confirm one synthetic booking. |
| Notification retry and delivery outcomes | Core outage/retry, stale lease, and financial-hardening transient/permanent failure tests use isolated transports. Actual production delivery remains an owner acceptance check. |
| Reconciliation and refund recovery | Financial-worker and hardening suites cover provider identity/amount mismatch, partial/pending/failed refunds, duplicate events, disputes, concurrent refunds, and immutable original payment/appointment history. |

Production Stripe identity/capabilities, live webhook delivery, scheduler execution against production, live email receipts for a paid booking, and live payment acceptance were not independently verified. No Render connector or Render API credentials were available. Deploy and activate manually using the ordered instructions above only when their prerequisites are satisfied.

| Validation | Result |
| --- | --- |
| TypeScript | Passed `npm run typecheck`; production build also passed its TypeScript phase. |
| Strict ESLint | Passed `npm run lint` with zero warnings; final selection/quote/test edits also passed targeted strict ESLint. |
| Prisma | Passed `npm run schema:validate` using a dummy loopback URL without attempting a database connection; this is schema validation, not production connectivity. |
| Production build | Passed `npm run build`; all 31 pages generated. |
| Full application regression | **600/600 passed**, zero failures or skips, with test-file concurrency one. |
| Disposable PostgreSQL | Quotes **27/27**, appointments **20/20**, financial hardening **20/20**; historical migration/catalog boundaries, restricted role, fixture identity, and cleanup verified. |
| PWA | Installation tests **38/38**, plus the existing PWA browser checks: manifest, Chromium eligibility, mobile layout, permission/install states, offline behavior, and no private-page caching. Physical-device installation was not claimed. |
| HTTP acceptance | Passed public routes, fail-closed protected/tenant routes, headers, health, and indexing checks without live providers or a database. |
| Application HTTP regression | Passed synthetic registration, verification, login, CSRF, onboarding, publication, privacy, uploads, service-only idempotent payment/confirmation/calendar, and free-quote payment rejection. |
| Focused browsers/accessibility | Both direct/preview and quote journeys passed; **13 scans, zero violations**, zero page errors. Dashboard tested at 320/390/1280 widths; fixed/range quote selection, disabled/enabled presentation, retained information, refresh, and one synthetic confirmation verified. |

Earlier mixed parallel runs encountered a fixed-date quote-test authorization expiry, a five-second PostgreSQL transaction timeout, a refund-concurrency test failure, and a screening recognition timeout. The quote API test now uses its existing fixture date for `Date` as well as explicit service calls; production token lifetimes are unchanged. PostgreSQL suites and all 600 application tests passed on isolated sequential reruns. No application financial, transaction-timeout, or screening limits were changed to make tests pass. Local test results do not resolve or establish production provider readiness.

Mobile screenshots (synthetic local evidence, intentionally not committed):

- `artifacts/quote-journey/browser/dashboard-390.png`
- `artifacts/quote-journey/browser/direct-selected-390.png`
- `artifacts/quote-journey/browser/quote-calendar-390-1.png`
- `artifacts/quote-journey/browser/selected-appointment-390-1.png`

Exact changed-file inventory, mapped to the owner's numbered requirements:

| File | Authorized scope |
| --- | --- |
| `app/api/core/route.ts` | 1: return existing Checkout capability with read-only direct calendar data. No gate is opened. |
| `app/globals.css` | 1, 3: selected-time outline and the specified dashboard arrangement only. |
| `components/core/Dashboard.tsx` | 3: approved navigation/header arrangement and original notification settings moved intact. |
| `components/core/QuotePage.tsx` | 1, 2: selected appointment summary and concise booking wording; fee-help access retained. |
| `components/core/QuoteTerms.tsx` | 2: concise authoritative fixed/range terms and labor designation; estimate reasons retained. |
| `components/core/RequestForm.tsx` | 1: restore the chosen slot for the already-selected combined fulfillment method. |
| `components/core/SelectedAppointment.tsx` | 1, 2: shared readable selected-date/time and fee summary. |
| `components/core/SiteCalendar.tsx` | 1, 2: single selection, capacity-aware Continue, advertised/quoted price, and shared summary. |
| `scripts/four-corrections-browser.mjs` | 1, 6: existing direct/preview regression updated for explicit selection then Continue, including combined fulfillment. |
| `scripts/quote-appointment-browser.mjs` | 1–3, 5, 6: selection, concise terms, dashboard, and isolated disabled/enabled payment acceptance. |
| `tests/free-quotes.test.ts` | 1, 5: pin the existing quote API test's clock so authorization does not expire relative to the real date. No production token lifetime changes. |
| `tests/launch-interface.test.ts` | 1, 2, 6: business-local selected date, fixed/range price, and labor/designation regressions. |
| `tests/public-experience.test.ts` | 2, 6: update assertions for the approved concise fee summary; retained downstream disclosures remain checked. |
| `docs/COMMERCIAL_LAUNCH_ACCEPTANCE.md` | 4–6: gate inventory, findings, manual activation sequence, validation, and scope audit. |

The complete 14-file diff and inventory were reviewed and mapped to the authorized requirements. No unrelated changes remain. Automated scope checks also confirmed that the original stylesheet is an unchanged prefix, the original default quote-terms rendering is identical, the quote-conversion handler is unchanged, and notification controls were moved unchanged. `git diff --check` passed. Production activation remains conditional; neither the interface's enabled state nor successful mocked payments authorize a live charge.
