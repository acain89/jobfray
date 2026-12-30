# JobFray administrator dashboard

Assignment 30 is incremental to `e09b0989999e67c3f7c64ecaf509b8fedc287763`. It changes administration, not the public review policy, worker checkout, appointment authority or financial history.

## Access and navigation

Open `/admin`. The login uses the existing account, password, CSRF and session infrastructure. An active verified identity must satisfy both `JOBFRAY_ADMIN_EMAILS` eligibility and the explicit `JOBFRAY_ADMIN_ACCOUNT_IDS` grant. Registration, email reuse and an administrator-only account without a business cannot grant privileges. Independent administrator provisioning remains the procedure in [EMAIL_REUSE_AND_ADMINISTRATOR_RECOVERY.md](EMAIL_REUSE_AND_ADMINISTRATOR_RECOVERY.md).

The shell has independent URLs: `/admin`, `/admin/businesses`, `/admin/bookings`, `/admin/financials`, `/admin/reviews`, `/admin/support`, `/admin/system`. Main navigation uses real links, supports browser history and refresh, and lazy-loads detailed management tools. Section URLs can contain nonprivate tab/status filters. Searches containing names, phone numbers or email addresses are sent in a CSRF-protected POST body, not placed in URLs or persistent browser storage.

Every new API request rechecks current server-side administrator authorization, including aggregate-cache hits and CSV downloads. Responses use `private, no-store`. The existing service worker remains network-only for documents and does not cache API responses. No tokens, password hashes, provider keys or raw notification bodies are exposed. Aggregate caches contain only statistics, are private to the server process, bounded to 20 variants and expire after 45 seconds. Concurrent identical aggregate reads share one request; only one distinct aggregate query per process may run at a time. Authorization is not cached. Overview refreshes approximately every 60 seconds while visible, coalesces manual/automatic activity and aborts obsolete reads. Provider calls never occur during reports or refresh.

## Metric definitions

All new platform reporting uses **America/Chicago**. UTC storage and original business appointment timezones are unchanged. Numeric visible dates use MM/DD/YYYY and times use AM/PM. Existing detailed reconciliation explicitly retains its original UTC date contract.

| Metric | Calculation and limitations |
|---|---|
| Total accounts | Nondeleted worker registration identities, verified plus unverified. Currently pinned administrator-only identities without any business are excluded. Customers are not accounts. Past administrator-only identities cannot always be identified after their grant is removed; no email/name/test-ID heuristics are used. |
| New accounts | Distinct registration identities created in the reporting period, including identities subsequently deleted. Email reuse creates a new identity and does not merge history. |
| Account breakdown | Businesses includes verified, unverified, deleted and historical registration counts and a separate account-level listing for unfinished registrations. |
| Published websites | Current PUBLISHED business, nonnull published content, active verified nondeleted owner. Suspended/deleted/draft/unpublished websites are excluded. |
| Successful bookings | Distinct confirmed request identities with recorded successful USD payment events matching the immutable checkout-fee snapshot and primary settled payment identity (or unambiguous historical single payment). Duplicate events do not add bookings. Free quotes, unpaid attempts and unconfirmed paid failures do not add bookings. Later refunds or account deletion do not erase gross booking activity. |
| Gross booking revenue | Actual collected amounts from distinct recorded provider payment identities matching immutable snapshots; includes retained historical $2/$3/$4/$5 fee contracts. It is not business service-payment revenue. A paid failure requiring a refund is still collected gross, even though it is not a successful booking. |
| Refunds | Successful provider-confirmed/local reconciled refunds, deduplicated by refund identity and payment. Pending, failed and simulated refunds do not reduce actual revenue. A historical completed-refund record with missing provider identity/amount makes the relevant refund/net evidence incomplete; the original booking fee is never substituted as the actual refund amount. Provider-confirmed amounts take priority over incomplete local metadata. All-time refund totals are exact only when the amount evidence is complete; otherwise the total is marked unavailable. Existing facts do not persist authoritative provider-effective dates for every refund: date-specific refund/net cells remain N/A whenever refunds exist, rather than presenting recorded resolution dates as exact provider dates. Recorded resolution-time allocations remain inspectable as explicitly qualified evidence. |
| Processing expenses | Authoritative financial observations only. Missing payment expenses or incomplete balance facts produce N/A, not zero. Recorded refund/dispute fees are included alongside payment processing expenses. Expenses and dispute adjustments are attributed to their original payment-recording period; subsequent observations can restate that period. |
| Net revenue | Gross minus successful refunds minus complete actual expenses plus recorded dispute adjustments. N/A if required expense, adjustment or refund-date evidence is incomplete. Before tax, not net business profit. Existing unknown tax liabilities remain unknown. |
| Refunded vs retained bookings | Gross successful bookings with at least one successful refund against their settled booking payment are distinguished from those with no recorded refund; duplicate-charge refunds are separate financial activity. A partial refund is a refunded booking for this activity split; the underlying amounts and detailed reconciliation retain partial/full distinctions. |

### Financial timing limitations

Historical payment events store the immutable application processing/recording time, not a universal provider occurrence timestamp. Existing refund facts do not universally store the authoritative refund-effective date. The dashboard does not fabricate either date. Its tooltips explain recording-time attribution; missing provider-effective refund timestamps prevent an exact period refund or net. Stripe settlement availability dates are not silently substituted for refund occurrence dates. Independent provider reconciliation and an additive prospective timestamp design would be needed before claiming universal provider-effective-date accounting. No live provider reads or historical evidence rewrites are performed by the dashboard.

### Average daily bookings per published business

The numerator is successful paid bookings recorded within the same businesses' audited eligible publication intervals. The denominator is the intersection of those intervals with the reporting period, in elapsed seconds divided by 86,400. Partial days are prorated; DST follows actual elapsed time. A continuously published business therefore has 23/24 or 25/24 exposure on a DST transition day. This is an explicit 24-hour business-day measure, not an invented full calendar day.

Existing transactional WEBSITE_PUBLISHED, WEBSITE_UNPUBLISHED, BUSINESS_SUSPENDED and ACCOUNT_DELETED audits establish intervals; persisted owner deletion additionally caps exposure. Repeated publication starts another adjacent interval without double-counting. Zero-booking businesses contribute exposure. Missing publication history, or opposing eligibility changes with indistinguishable audit timestamps, is excluded from both numerator and denominator and flagged as tracked-history-only. No exposure produces N/A. Prospective tracking already exists in these transactional audit paths, so no new table, baseline backfill or migration is required.

The informational planning benchmark is 0.50 bookings per business per day. It affects no business behavior, payment decision or eligibility calculation.

Charts use daily aggregation for 7/30/90-day ranges and monthly aggregation for 12-month/all-time ranges. Zero periods are generated inside the known record history. Missing net values are gaps, not zero. Published-website history is available only when the tracked history is complete. The chart has focus/touch values, an accessible table and an expanded dialog.

## Preserved management authority

| Section | Tools |
|---|---|
| Businesses | Published/default status filters, searchable bounded businesses and account registrations, historical/deleted identities, inspection and existing suspension action. No reactivation or subdomain restoration. |
| Bookings | Appointment-date/status search and inspection; recorded business timezone; payment/refund separation and bounded historical activity. No new cancellation, completion or refund authority. |
| Financials | Transactions by collected payment identity; local refund obligations separated from completed refunds; recorded-range summaries/CSV; existing UTC financial reconciliation and page-level JSON export; existing evidence-bound refund authorization/retry. |
| Reviews | Reported/pending, published, hidden and history views. Existing immutable negative reviews, verified-booking evidence, version-fenced moderation and directory summaries are preserved. No separate public website/preview review section. |
| Support | Unresolved and resolved no-show claims, account-closure follow-ups, abuse reports and protected receipt recovery. Closure resolution never cancels/completes/refunds an appointment. |
| System | Existing fixed-record worker health, retries, failures, quarantined notifications and advanced receipt-key incident controls. No environment-variable or infrastructure-secret editing. |

Consequential actions require explicit confirmation and the existing independent server-side checks. Viewing, filtering, refreshing and exporting never queue financial operations. Rate-limit buckets are the only normal administrative-read defensive writes. Previously authorized refund obligations and Assignment 28 protections remain unchanged.

CSV exports are bounded aggregate reports matching the selected period; they contain no customer contact data. Every cell is escaped and formula-leading strings are neutralized. Transaction-level reconciliation retains its existing bounded page export; this change does not promise an unbounded full-ledger CSV download.

## Database and performance

Production reporting uses PostgreSQL aggregation inside the existing admitted, time-limited transaction. It does not load whole account/payment tables into Node, issue provider requests, or perform a separate application query per business. Record pages use indexed ID keyset pagination, fetch at most 26 rows, and return 25. Explicit booking inspection includes at most 25 audit actions. Existing account email, owner, business/status, provider, request-snapshot, operation-kind/state and audit-scope indexes remain in use.

Daily payments/accounts/refunds are grouped before joining chart buckets. Publication exposure uses bounded period intersections. PostgreSQL JIT is disabled transaction-locally for the report query to avoid compilation overhead on small instances; no persistent database setting changes. Existing one-connection application pool, two-connection role budget, serializable transactions and admission controls remain unchanged. New administrator aggregate/record SQL has a tighter transaction-local 3-second statement deadline; a report timeout returns a recoverable error rather than entering the generic transaction retry loop. Financial mutation deadlines and protections are unchanged. Reports can fail recoverably under pressure rather than weakening financial protections.

All-time aggregates still require database work proportional to the financial history. Substring name/email searches and JSON expression date scans are not promised constant-time at millions of rows. Before large-scale workloads, measure uncached report latency, statement timeouts, DB CPU/temp spill, search latency and connection waits. Consider separately reviewed expression/date indexes, trigram search indexes or an incrementally maintained daily analytics projection only when measurements justify them. Such changes require their own migration, identity approval and rollback review; no historical migration SQL or catalog baseline is changed here. No extra paid service is required for this release.

Synthetic performance measurements and actual validation results are recorded below after execution. Local mock/disposable tests do not establish production capacity or real provider interoperability.

## Deployment and rollback

1. Review the [incremental release inventory](RELEASE_FILE_INVENTORY.md) and final validation evidence. Do not include artifacts, screenshots, local clusters, environment files or `powershell_script.txt`.
2. Preserve current verified backup/restore readiness and normal deployment safeguards. No migration, data cleanup or database ledger change is required.
3. Preserve current `JOBFRAY_ADMIN_EMAILS` and `JOBFRAY_ADMIN_ACCOUNT_IDS`. No automatic administrator provisioning is introduced. Preserve `JOBFRAY_EMAIL_REUSE_ENABLED=1`, `NEXT_PUBLIC_JOBFRAY_POLICY_WRITER=previous` at build/runtime and `JOBFRAY_GEOGRAPHY_WRITES_PAUSED=1` for the current checkpoint configuration. No new mandatory environment setting is added.
4. Use the existing build/start commands and existing worker scheduler/modes. Do not activate indexing/retention. This release changes neither worker cadence nor financial execution gates.
5. After separately authorized deployment, verify direct login, nonadministrator denial, Overview counts against independent recorded evidence, N/A expenses, section navigation, report downloads, worker health and owner-approved administrative workflows. Do not perform a real refund merely to test the interface.
6. Rollback may return to the complete `e09b098` artifact with its Assignment 29 readers and ID grants intact. The new read surfaces require no destructive data reversal. Do not roll back to pre-29 identity readers, unset administrator protections, restore financial data to undo provider actions, or resume old queued notifications with incompatible workers. Existing pending payment/refund recovery must continue.

No policy version, service price, consent record, archived policy, public review behavior, migration or historical financial record is modified. Production identity/configuration checks remain owner responsibilities.

## Local performance evidence

Owned PostgreSQL 17 fixtures, Windows/Node 22, five uncached samples per size, one application connection, one eligible published business, no providers. Account and payment volume were scaled; large multi-business publication histories were not benchmarked. These are local measurements, not production capacity guarantees.

| Synthetic accounts | Collected payments | Median | P95 | Node RSS | Connections |
|---:|---:|---:|---:|---:|---:|
| 101 | 101 | 21 ms | 49 ms | 89 MiB | 1 |
| 1,001 | 1,001 | 117 ms | 167 ms | 88 MiB | 1 |
| 10,001 | 1,001 | 375 ms | 429 ms | 85 MiB | 1 |

A development query carrying full account/business JSON and using default JIT reached 4,861 ms median / 18,041 ms P95 at 10,001 accounts. Projection narrowing and transaction-local JIT disabling produced the results above; timeout protection bounds future pressure. This does not benchmark 100,000 businesses or millions of payments. Such volumes require measured query plans and potentially an additive indexed analytics projection, reviewed separately.

## Assignment 30 verification notes and corrected development failures

At completion of Assignment 30, the full Node command passed 1,109 tests with no failures or skips (an earlier full run passed 1,108 before the additional historical-closure regression). The separate PWA installation suite passed 38 tests. Administrator unit and PostgreSQL suites each passed 29/29, including review-filter and missing historical-closure evidence assertions. The ten PostgreSQL suites below total 202 passing cases, plus separate connection acceptance.

Development failures were investigated rather than bypassed:

- PostgreSQL report/inspection aliases required explicit quoting. Corrected queries subsequently passed the complete administrator PostgreSQL suite.
- Attempts to create historical fee variants through the modern service catalog correctly failed its integrity guards. The historical test now reads the runner's genuine pre-catalog owned fixture in a read-only transaction; migration and financial hashes remain protected. No guard was relaxed.
- One early disposable run reported a transient native connection failure while later cases in the same run could connect. Its root cause was not established. Subsequent fresh complete runs passed; this is not evidence of production connectivity.
- One later PostgreSQL run hit the configured three-second reporting deadline on the administrator-only fixture and returned the intended recoverable 503. The other 28 cases passed. No deadline or assertion was relaxed; the subsequent fresh strict run passed all 29. Local resource pressure is possible but the underlying timing cause was not established.
- Strict React effect/cleanup lint findings were corrected with guarded asynchronous initialization and stale-response fencing; lint rules were not disabled.
- Reserved synthetic subdomains and mismatched checkpoint/normal consent fixtures were correctly rejected. Fixtures now use valid names and match the build's writer mode.
- Browser selectors were scoped to admin content to exclude Next's route announcer. Dropdown accessible names were made explicit. The no-show browser now asserts and accepts the required confirmation instead of relying on Playwright's default dismissal. No financial/review assertions were removed.
- Screenshot review identified small SVG text in the compact layout and encoded separators. Responsive SVG geometry and UTF-8 separators were corrected.

Synthetic screenshots and detailed logs are local diagnostics under `artifacts/` and are deliberately excluded from the release. Tested viewport/browser details and final command results follow below. A console-instrumented run also hit the original five-second navigation assertion; the failure snapshot showed the requested heading after the deadline. A fresh strict rerun passed without increasing any timeout. Its underlying transient timing cause was not established.

The publication chart and business-day rate are explicitly identified as audited history. A missing historical transition cannot be reconstructed merely from today's status. The displayed unknown-history count identifies missing evidence for businesses with a retained published snapshot; it cannot prove that every unlogged legacy draft or unpublished business was never published. Rates describe the provable audit cohort, not a fabricated universal historical census. Current published-website totals remain exact for current stored eligibility.

A last publication audit is not extended to the present when current business eligibility contradicts it and no authoritative closing event or owner-deletion timestamp exists. That unsupported open interval is excluded rather than fabricating business exposure; independent gross financial history remains counted. A regression simulates this missing legacy closure evidence without deleting immutable audits.

## Final validation commands and outcomes

All application/database/browser commands ran with scrubbed child environments, owned loopback fixtures and mocked providers. Build/schema checks used a deliberately unreachable loopback database URL with production execution/provider/indexing/retention gates disabled; the network guard prevented external application requests. The checkpoint build set `NEXT_PUBLIC_JOBFRAY_POLICY_WRITER=previous` and `JOBFRAY_GEOGRAPHY_WRITES_PAUSED=1` in the child process only. No environment file or live setting was changed. Heavy commands ran sequentially. The Node suite used two test-file processes to stay within the local memory budget.

| Command | Final result | Seconds |
|---|---|---:|
| `node --import tsx --test --test-concurrency=2 tests/*.test.ts` | PASS ? 1109 tests, zero failures/skips | 860 |
| `node --test tests/pwa-installation.test.mjs` | PASS ? 38 tests, zero failures/skips | 1 |
| `node --import tsx --test tests/admin-dashboard.test.ts` | PASS ? 29 tests, zero failures/skips | 57 |
| `node scripts/worker-onboarding-postgres.mjs --admin-dashboard` | PASS ? 29 tests, zero failures/skips | 174 |
| `node scripts/worker-onboarding-postgres.mjs --payments` | PASS ? 47 tests, zero failures/skips | 234 |
| `node scripts/worker-onboarding-postgres.mjs --account-deletion-refunds` | PASS ? 27 tests, zero failures/skips | 157 |
| `node scripts/worker-onboarding-postgres.mjs --retention` | PASS ? 7 tests, zero failures/skips | 64 |
| `node scripts/worker-onboarding-postgres.mjs --lifecycle` | PASS ? 7 tests, zero failures/skips | 62 |
| `node scripts/worker-onboarding-postgres.mjs --email-reuse` | PASS ? 21 tests, zero failures/skips | 152 |
| `node scripts/worker-onboarding-postgres.mjs --dashboard` | PASS ? 15 tests, zero failures/skips | 97 |
| `node scripts/worker-onboarding-postgres.mjs --consent` | PASS ? 10 tests, zero failures/skips | 75 |
| `node scripts/worker-onboarding-postgres.mjs --discovery` | PASS ? 19 tests, zero failures/skips | 265 |
| `node scripts/worker-onboarding-postgres.mjs --appointments` | PASS ? 20 tests, zero failures/skips | 118 |
| `node scripts/database-connections-postgres.mjs` | PASS ? two-process budget, third-process rejection, rollback, zero connections after shutdown | 53 |
| `node --import ./scripts/verification-network-guard.mjs node_modules/next/dist/bin/next build --webpack` | PASS | 89 |
| `node --import ./scripts/verification-network-guard.mjs node_modules/next/dist/bin/next build --webpack (checkpoint child environment)` | PASS | 98 |
| `node node_modules/typescript/bin/tsc --noEmit` | PASS | 10 |
| `node node_modules/eslint/bin/eslint.js . --max-warnings=0` | PASS | 56 |
| `node node_modules/prisma/build/index.js validate` | PASS | 1 |
| `node scripts/admin-dashboard-browser.mjs` | PASS ? 81 responsive/axe scans; zero unexpected console/page errors | 131 |
| `node scripts/admin-dashboard-browser.mjs (checkpoint child environment)` | PASS ? 81 responsive/axe scans; zero unexpected console/page errors | 121 |
| `node scripts/worker-dashboard-browser.mjs` | PASS | 110 |
| `node scripts/financial-hardening-browser.mjs` | PASS | 35 |
| `node scripts/email-reuse-browser.mjs` | PASS | 53 |
| `node scripts/dashboard-public-browser.mjs` | PASS | 88 |
| `node scripts/workspace-modernization-browser.mjs` | PASS | 65 |
| `node scripts/dec21-refinements-browser.mjs` | PASS | 216 |
| `node scripts/checkout-recovery-browser.mjs` | PASS | 36 |
| `node scripts/customer-lifecycle-browser.mjs` | PASS | 104 |
| `node scripts/policy-consent-browser.mjs` | PASS | 36 |
| `node scripts/policy-consent-browser.mjs (checkpoint child environment)` | PASS | 45 |
| `node scripts/pwa-browser.mjs` | PASS | 29 |
| `node scripts/pwa-visibility-browser.mjs` | PASS | 11 |
| `node scripts/http-smoke.mjs` | PASS | 5 |
| `node scripts/phase3-smoke.mjs` | PASS | 7 |

Official npm registry checks (no installation or dependency changes):

| Command | Actual result |
|---|---|
| `npm.cmd audit --include=dev --registry=https://registry.npmjs.org --fetch-timeout=30000 --fetch-retries=0 --json` | Exit 0; zero advisories in every severity category |
| `npm.cmd audit --omit=dev --registry=https://registry.npmjs.org --fetch-timeout=30000 --fetch-retries=0 --json` | Exit 0; zero production advisories |
| `npm.cmd ls --all --include=dev --json` | Exit 0; no missing/invalid versions; two existing optional WebAssembly annotations described below |

The local installed tree annotates `@emnapi/runtime@1.11.3` and `@img/sharp-wasm32@0.35.5` as extraneous optional platform packages. Both are present in the unchanged lockfile and their local package files predate this assignment (12/26/2026). They are not a newly introduced dependency or a security advisory. No root dependency pruning, package upgrade or lockfile rewrite was performed. Render should continue using the existing deterministic `npm ci --include=dev --ignore-scripts` build procedure. No clean-install or Linux/Render execution claim is made for this assignment.

### Browser scope

Chromium 159.0.8154.113, synthetic local data only. New administrator screens were tested at 320, 375, 390, 430, 768, 1024, 1366x768, 1440x900 and 1920x1080. Both normal and checkpoint admin runs completed all 81 scans. Desktop Overview and oversized-value fixtures fit one laptop screen at both specified laptop sizes; smaller sizes scroll naturally without horizontal page overflow. Mobile form text and header/navigation touch targets have explicit sizing assertions. Chart focus/touch controls, data table, expansion, dialog closure, password visibility, filters, record inspection, CSV download, navigation history, reload, denied access, logout and recovery were exercised.

The worker/review suite passed 48 scans, financial hardening 16, email reuse 28, dashboard/public 49, workspace modernization 18, account closure/support 88, checkout recovery 20, customer lifecycle 63, and each consent-mode run 12. Counting one final run of each configuration gives 516 recorded axe/responsive scans including both administrator configurations and both consent configurations. No detected violations or page errors were reported. Expected 401/403 responses and explicitly injected 500/503 network failures are separately recorded; unexpected console errors are zero in both final admin runs. PWA suites additionally verified installation/offline/private-cache behavior with local browser fixtures. This is not physical-device, screen-reader, Firefox or WebKit certification.

Representative screenshots (local diagnostics, excluded from staging):

- `artifacts/admin-dashboard/browser/administrator-login-390.png`
- `artifacts/admin-dashboard/browser/administrator-overview-1366.png`
- `artifacts/admin-dashboard/browser/administrator-overview-390.png`
- `artifacts/admin-dashboard/browser/synthetic-large-values-1366.png`
- `artifacts/admin-dashboard/browser/administrator-businesses-390.png`
- `artifacts/admin-dashboard/browser/administrator-financials-1366.png`

### Connection acceptance evidence

The disposable two-process mixed HTTP test measured 140 samples: median 215 ms, P95 1,052 ms and P99 1,102 ms (rounded). Peak application connections were two, a third process was rejected, no idle transaction remained after batches, and connections returned to zero after shutdown. These are mixed application/worker measurements, not administrator aggregate latency or production capacity. The separate 100,001-event historical census fixture shares one booking and does not establish distributed financial/provider throughput.

### Release review and remaining limits

The [release inventory](RELEASE_FILE_INVENTORY.md) contains 56 combined Assignment 30/31 entries, 33 modified and 23 new, incremental to `e09b098`. Whitespace validation (`git diff --check`) and an explicit UTF-8/trailing-whitespace/inventory check cover new and tracked files. The changed-file credential-pattern scan found no matches; it does not replace operator secret review. `powershell_script.txt` remains unchanged, untracked and excluded. No files are staged. Prisma/schema/migrations, package manifests/lockfile, policy archives and environment files remain unchanged. All owned PostgreSQL clusters and browser/server processes were stopped. The new administrator suites removed their fixture roots through guarded cleanup. Existing smoke tooling retains inactive synthetic diagnostic fixtures under ignored `artifacts/`; these, screenshots and logs must remain excluded from the release.

Production login/grants, actual provider observations, independent historical financial reconciliation, live worker health, Render resource usage and browser behavior on physical devices still require owner verification after a separately authorized deployment. Historical provider-effective refund timestamps and universal pre-audit publication periods cannot be reconstructed locally. Current all-time aggregates still scan relevant historical data and may require a separately reviewed indexed daily projection at much larger volumes. No new mandatory environment variable, schema/index migration, Render service, worker mode or recurring infrastructure cost is required. No commit, push, deployment, indexing or retention activation was performed.

Additional local release checks passed: `node --check scripts/admin-dashboard-browser.mjs`, `git diff --check`, exact comparison of Git paths against all Assignment 30 inventory entries (the combined 30/31 inventory is verified separately), strict UTF-8/trailing-whitespace/EOF inspection of new and tracked files, changed-file credential-pattern inspection, zero staged files, unchanged protected schema/migration/package/policy/environment paths, and the unchanged excluded PowerShell file hash. HEAD remains `e09b0989999e67c3f7c64ecaf509b8fedc287763`.

Growth comparisons are omitted when the previous local wall time did not exist during a DST gap, when the prior denominator is zero, or when the current month-day exceeds the previous month's length. For example, March 31 does not report a February percentage; leap-year March 29 can compare against February 29. The report never presents a shorter prior month as an equivalent elapsed period.

Assignment 31 adds compact operational status and a System monitoring panel without changing financial authority. See [monitoring and retention runbook](OPERATIONAL_MONITORING_AND_RETENTION.md). A healthy worker is distinct from successful individual operations; missing or stale monitoring evidence displays unavailable. Secret URLs are never returned.

The final combined 30/31 validation passed 1,179 Node tests and 38 separate PWA tests, with zero failures/skips. Thirteen disposable PostgreSQL suites passed 314 overlapping case executions plus connection acceptance; all owned clusters were removed. Current administrator monitoring browser coverage passed 126 scans in each configuration, including explicit endpoint denials for unverified, deleted-session and reused-email/unapproved-ID identities. See the [combined verification evidence](OPERATIONAL_MONITORING_AND_RETENTION.md) for exact commands, results, failed development attempts and limitations.
