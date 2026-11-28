# Assignment 15A.2 - Location privacy and security remediation

Status: local implementation and final isolated acceptance are complete; all 68 implementation paths remain uncommitted for review. Production readiness and live-provider acceptance are not claimed. Final results were recorded on November 28, 2026.

Proposal checkpoint: `c70c90152f1dbf003f187898656f1292d424429d`, `docs: preserve location privacy remediation proposal`. Baseline branch and HEAD matched `feat/jobfray-rebuild` / `aa588a81a51b92ee1a2d7ef7ccd03a8ba4ff236a`; only the reviewed proposal was untracked. The entire proposal was read before implementation. The original HTTP smoke file remains untouched with its established 169 CRLF line endings.

## Public/private geographic separation

`Business.publicGeography` is an additive version-2 JSON contract: an owner-confirmed, server-geocoded public ZIP centroid; a public ZIP label; confirmation time; server-issued revision; and explicitly chosen per-service public mobile coverage radii. The private operating coordinates/address and original operational travel radii are retained separately. Public coverage is not computed by fitting a circle to the private point and never silently expands private travel limits. All mobile services share one stable public anchor.

Both indexed PostgreSQL discovery and the file/memory fallback match, measure, rank and paginate against the confirmed public anchor and public coverage only. The SQL path requires a version-2 directory projection matching the business's public anchor, preventing a stale private-coordinate projection from becoming a fallback. Mobile discovery retains the five-mile preliminary tolerance; storefront search retains the 50-mile boundary, centered on the public anchor. Search coordinates are validated before rounding consistently to two decimal places. Cursor ranks may disclose the intentionally public anchor, never the private operating point. Availability continues using calendar, fixed duration/buffers, capacity, notice and publicly eligible fulfillment; no private-origin travel estimates are introduced.

Owner writes certify `distance(private, public) + publicRadius + 0.01 <= privateRadius` and `privateRadius - publicRadius - 0.01 >= 1 mile`. Existing certified coverage cannot be invalidated by an operating-point or service-radius edit. Relevant changes rotate a server-owned geography revision; unrelated website autosaves do not. The comparison uses explicitly ordered geographic fields rather than raw JSON serialization, so PostgreSQL JSONB key ordering and ordinary service-description edits cannot spuriously invalidate an address proof. Additional unreviewed mobile services pause new mobile admission until the worker confirms coverage for every active mobile service. A very short private limit (1.01 miles or less) cannot support positive public coverage. The worker receives a clear choice to reduce public coverage, review a different public ZIP or explicitly reconsider the private travel limit; the application does not make that decision for them.

A mathematically equivalent addition-form reserve comparison avoids subtractive floating-point cancellation at the exact 1.02/0.01 or 9.01/8-mile boundary; the safety margin and reserve are not reduced. The same comparison is used by application and SQL certification.

The public geography form is available in website preparation and Business Settings. It begins unconfirmed, never auto-publishes a private ZIP and obtains coordinates exclusively from the configured ZIP geocoder after owner authorization. Customer payloads use a dedicated public configuration type with `publicCoverageRadiusMiles`; the private `radiusMiles` field is omitted. Builder previews use the same public-facing meaning. Public website location labels and structured metadata use the approved public area, not the operating ZIP/address.

### Address admission and adversarial boundary

Quotes, direct booking, retries and quote conversion use the same server admission service and key domain. A committed address budget precedes geocoding and geographic rejection: five distinct normalized addresses per business/browser, twenty per browser platform-wide and one hundred per trusted IP platform-wide, rolling 24 hours. All relevant bucket locks are acquired together. Rejected geocoding/public-area/configuration checks cannot roll back the committed budget. Repeating an address does not create another distinct-address entry, while existing booking/challenge/rate controls continue to bound repeated provider attempts. These budgets are abuse/cost controls, not the privacy proof.

Ten-minute internal server proofs are keyed to the request/capability, browser, business, service, mobile fulfillment and normalized-address keyed digest. Coverage lookups require finite, own numeric dictionary entries; inherited names such as `constructor`, `toString` and `__proto__` cannot masquerade as approved coverage for historical identifiers. Explicit own entries remain supported without prototype mutation. Proof state is server-only, contains no raw address or Turnstile token, and is not authority to read private records. Proof reuse still requires a fresh bot challenge for a new submission. Every new quote/hold transaction checks proof expiry, persisted identity, service/fulfillment, geographic revision and current whole-business certification under the tenant lock, then preserves strict exact-address private eligibility. Inconsistent mobile geography is rejected uniformly before address-specific geocoding; a private operational-attention record is raised for service-wide coverage/provider review. New admission records reference the public policy revision in immutable audit evidence. No capacity or payment is created by a proof alone.

Legacy businesses remain readable and their existing websites/subdomains remain reachable. They are excluded from new-policy discovery until explicit public-area review. Unreviewed mobile quotes/new holds fail closed, including new conversions of legacy unpaid quotes. Existing confirmed appointments, already-issued Checkout holds, historical quote terms, payment outcomes and refund obligations are not cancelled, rewritten or re-priced.

### Residual location limitations

Public references/coverage are intentionally discoverable. A centroid does not assert whole-ZIP coverage or an exact storefront door. External records, names, images, prior public information and deliberate relocations can narrow a location. The one-mile reserve is not a formal guarantee against all external knowledge. There is no comprehensive image/OCR screening. Private eligibility proofs retain a scoped geocoded customer point server-side; expiry is not automatic erasure. See the separate retention approval matrix. No production probing was performed.

## Password hardening

The current profile is `scrypt-v2-32768-8-3`: N=32768, r=8, p=3, 64-byte derived key, fresh random salt and 64 MiB maxmem per task. The old `scrypt-32768` N=32768/r=8/p=1 encoding remains valid. Only explicitly supported versions are accepted; malformed/extra encoding fields cannot select arbitrary resource parameters. At most two hashing tasks execute per process, with eight queued and explicit 429 overflow. Existing address/IP authentication limits remain. Failed legacy login verification is padded to the current CPU work profile rather than exposing an obvious lower-cost legacy-account timing class.

After successful verified authentication, legacy hashes are upgraded outside the transaction and installed only if the account hash still matches the verified hash under the account lock. A concurrent password reset or registration change cannot be overwritten. Existing passwords are upgraded without retroactive composition checks or mandatory resets. Registration ownership binding, superseded tokens, account recovery and session revocation remain intact.

The selected memory/CPU trade-off is one of the profiles listed in the current [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt). Local benchmark results are recorded below. They are not measurements of the intended Render host, whose CPU/memory budget and deployment behavior were not accessed. A separately authorized deployment acceptance must measure p95 latency and resource headroom at the intended process count; do not infer capacity from this local machine.

## CSP

The installed Next.js 16.4.6 CSP guide was reviewed. Proxy issues a fresh 192-bit nonce, replaces caller nonce/CSP headers on the forwarded rendering request and sets the matching response policy. The root layout explicitly opts into dynamic rendering; inline structured-data scripts receive the same nonce. HTML is private/no-store. This sacrifices static HTML/CDN caching and requires production capacity acceptance.

Production script policies have no `unsafe-inline` or `unsafe-eval`. Script attributes remain disabled. Non-HTML/static/error/redirect responses retain a restrictive static policy; raw webhook/API bodies are not reconstructed. Base/object/frame-ancestor, image/font/connect/form/worker and other security directives are retained. Turnstile's script/frame origin remains allowed; hosted Stripe Checkout continues as a top-level redirect. Existing PWA registration, worker scope and network-only sensitive-data behavior are unchanged.

Remaining exception: `style-src 'self' 'unsafe-inline'` remains necessary for existing constrained theme style properties and framework styles. This is a style exception, not permission for unnonced inline JavaScript. No arbitrary worker CSS/HTML is introduced. A same-origin/approved-script-origin allowlist remains; this is nonce-protected script execution, not a claim of protection against a compromised approved script source. Development alone permits `unsafe-eval` as required by the installed Next.js debugging guide. No other directive is broadened. Owner/security review of these documented residual limitations remains a launch requirement.

Browser acceptance caught an installed-framework integration defect: Next.js 16.4.6 selects the first directive beginning with `script-src` when extracting a nonce, so placing `script-src-attr` first caused it to miss the script nonce and block hydration. The policy now places `script-src` before `script-src-attr`, preserving both restrictions. A regression invokes the installed Next nonce parser directly, in addition to real rendered-script/injection checks. This was corrected without restoring script `unsafe-inline` or changing dependencies.

## Receipt capability lifecycle and recovery

Every confirmation read, protected photo read, calendar export, Checkout intent/retry, cancellation/no-show action and review authorization uses the shared server receipt-access check. Browser-cookie expiry is not the enforcement mechanism.

Legacy/primary capabilities expire 180 days after creation or the original appointment end, whichever is later. This covers an already-scheduled historical appointment plus six months without granting permanent bearer access. Rescheduling does not rewrite the original financial/appointment facts. Historical links already older than the server window require support recovery; there is no unbounded grandfather exception. Financial and appointment records remain preserved independently of link expiry. A customer may print/export a legitimate receipt while access is valid and request independently authorized recovery afterward.

Allowlisted, verified administrators may revoke one booking's receipt access or reissue to its existing recorded email after recording independent support/incident evidence. No bearer is returned to the administrator, no caller-selected destination is allowed, and all previous opaque generations plus the legacy bearer are invalidated atomically. Authorization records store reissued opaque 256-bit capabilities only as hashes with request scope and explicit 180-day expiry. The raw delivery link necessarily exists in the protected durable email outbox until approved redaction; database/backup access must therefore remain restricted. It is never logged or returned by the administrator API. If a delivery link has expired, reissue through support review rather than retrying an obsolete notification. Recovery delivery uses neutral wording and does not falsely claim an unpaid booking is confirmed. Historical records lacking a recorded email require separately reviewed support resolution; the application does not fabricate a destination or alter history.

An administrator can permanently cut off a legacy derivation-key version server-side. New holds fail closed while the configured current version is cut off; issuance shares the cutoff lock. Existing opaque recovery links are independent of that derivation key. Rotate the configured current key/version through a separately authorized release, then apply the incident cutoff to the compromised historical version and recover legitimate access through recorded-email delivery. Derivation-key retirement alone is not revocation. Historical already-issued raw links remain verifiable without a retired key only until their server expiry and only if not revoked. Provider-confirmed payment processing can issue an independent opaque delivery capability when an old derivation key is unavailable, so retiring a key cannot roll back a verified payment; explicit record revocation still wins. Existing authorized provider sessions and financial obligations are not cancelled by receipt revocation.

Revocation state is preserved and ordinary repository deletion rejects receipt revocation records. Backups/restores must include tokens, receipt state, key cutoffs and immutable audits, not only financial snapshots. After restoring an older backup, keep maintenance and Checkout restrictions active and replay independently preserved incident cutoffs/revocations before reopening access; otherwise an old backup could revive a previously revoked legacy bearer. Revocation cannot recall screenshots or data already downloaded, and does not undo a server operation already authorized before the cutoff.

## Retention and moderation

The full [retention approval matrix](RETENTION_APPROVAL_MATRIX.md) separates triggers, exact proposed periods, review/deletion actions, holds and recovery implications. Existing dry-run behavior is preserved. No automatic deletion, destructive redaction or retention scheduler is activated. Financial/accepted-quote/audit/review evidence has no invented legal deletion period. Moderation procedures remain unchanged, including manual image/contact-circumvention review, self-reported credential qualifications, review appeals, abuse investigation and impersonation handling.

## Database and release implications

Migration fifteen, `20261128000500_public_geography_v2`, adds public-geography validation triggers/functions and rebuilds only the derived directory projection from confirmed public anchors. Unconfirmed legacy rows are excluded, not silently converted. Prisma models/tables are unchanged because additions use the existing typed JSON-document contracts. All fourteen previous migration files and historical catalog snapshots remain pinned. The new acceptance baseline appends only the fifteenth boundary. No production migration was executed. The new SQL file uses LF bytes; Git filtered/unfiltered blob hashes agree, so checkpoint normalization cannot silently change its pinned checksum.

Before any later production migration: obtain backup/restore evidence including capability state; confirm the exact fourteen applied checksums; run the approved migration procedure; verify the new catalog/projection and restricted-role grants; retain public maintenance, disabled Checkout and disabled indexing; arrange explicit legacy worker coverage review. Do not rerun historical migrations or roll back by deleting financial history. Application rollback across the public-geography cutover requires preserving the new admission boundary, not returning to the vulnerable matcher.

No new provider credential or production environment variable is required. Existing `JOBFRAY_CONFIRMATION_KEY`, `JOBFRAY_CONFIRMATION_KEY_VERSION`, `JOBFRAY_CONFIRMATION_PREVIOUS_KEYS`, `JOBFRAY_CUSTOMER_ID_KEY`, administrator allowlist, trusted ingress, Turnstile, database and provider configuration remain applicable. No values are included here. No production settings were read or changed.

## Validation and final inventory

The final exact-source sweep passed. Intermediate failures are retained in ignored evidence logs and are not represented as successful acceptance. The CSP integration and fixture issues were corrected and the affected checks were rerun; no failure was bypassed or skipped. Synthetic provider transport and local Chromium do not establish live Stripe/Turnstile/email/Web Push/Cloudinary/Geocodio interoperability or physical-device delivery. Existing legal/tax, retention, production configuration, backup/restore and physical-device release requirements remain open.

## Adversarial acceptance design and coverage

The added 19-case `tests/location-security.test.ts` suite runs both against MemoryRepository and a freshly provisioned restricted-role PostgreSQL repository. Synthetic workers use explicit confirmed public ZIPs; fixtures do not silently convert historical production coverage. Tests vary private points and travel limits while holding public geography fixed, repeat a 133-query adversarial search grid, compare result presence/distance/ranking, check tiny radii and exact reserve boundaries, reject inherited-property coverage, enforce whole-business consistency, and verify legacy review plus attention recovery. Address admission tests cover invalid geocoder results, out-of-public-area rejection, shared limits across interfaces, concurrent consumption, per-browser and trusted-IP aggregation, scoped proof substitution, expiry, geographic edits and unrelated-edit stability. Public response tests strip private travel limits even from accepted-quote customer projections while preserving original stored snapshots.

Real local HTTP/browser acceptance additionally mixes three rejected quote addresses and two rejected booking addresses for one browser/business, then verifies the sixth attempt receives 429 without an additional request or payment. Exact private eligibility is checked only after the public-circle gate, whose complete coverage has already been certified. The privacy argument is this common public acceptance boundary; rate limiting is defense in depth. A certified private-point change does not change the admitted public address set. An inconsistent configuration fails uniformly before geocoding and requires worker review, rather than leaking the boundary through address-dependent success.

The acceptance suite also exercises legacy password verification/upgrades and resource overload, receipt expiry/reissue/revocation, current-key incident cutoff, provider-confirmed receipt recovery when historical keys are retired, cross-business/admin rejection, and the installed Next.js nonce parser. Existing quote, appointment, refund, webhook, publication, tenant-isolation, media and PWA tests remain required. No test is skipped to achieve acceptance.

## Search measurements

Fresh local PostgreSQL 17, restricted role, pool four, synthetic directory, post-load ANALYZE, warm cache, three measured runs after warmup. These are complete local search calls including repository overhead, not production capacity estimates or geocoder/provider benchmarks.

| Businesses / offerings | Search times (ms) | Median (ms) | Queries / call | Public payload bytes |
| --- | --- | --- | --- | --- |
| 100 / 200 | 135.55, 123.60, 137.85 | 135.55 | 5 | 14,595 |
| 1,000 / 2,000 | 139.51, 152.28, 144.21 | 144.21 | 5 | 14,479 |
| 10,000 / 20,000 | 197.70, 204.05, 215.46 | 204.05 | 5 | 14,342 |

Evidence: ignored `artifacts/discovery-11/performance.json`; the disposable cluster was stopped and its nonce-owned storage removed.

## Release decisions and prerequisites

1. Review and approve this uncommitted implementation and additive migration. Apply no production migration until backup/restore and restricted-role acceptance include receipt revocations, key cutoffs and tokens. Never restore the old private-coordinate discovery matcher as a routine rollback.
2. Arrange explicit worker review of public ZIP/coverage for legacy businesses. No precise private-origin fallback is provided. Workers with insufficient travel limits need an explicit coverage/location/travel decision; the application cannot manufacture safe coverage.
3. Benchmark the chosen password profile and dynamic SSR on the intended Render instance and process count under separately authorized deployment acceptance. Local resource measurements do not establish production p95 latency or memory headroom.
4. Obtain explicit review of the 180-day receipt policy, independent support identity checks and historical no-recorded-email recovery procedure. The implemented reissue always uses the immutable recorded email; no alternate-address bypass is supplied. Preserve/replay incident cutoffs when restoring backups.
5. Review the documented CSP style allowance and approved-origin script residual risk. Verify that Cloudflare/Render preserve the application CSP and never cache nonce-bearing HTML during later authorized deployment acceptance. Actual live Turnstile/Stripe and provider delivery acceptance remain separate; mocked/local tests are not live evidence. No comprehensive image/contact-circumvention screening is claimed.
6. Approve legal/tax, privacy, moderation and retention decisions separately. The retention matrix is a proposal; financial/audit records are not ordinary deletion candidates. Keep destructive jobs disabled.
7. Preserve maintenance, disabled Checkout and disabled indexing until the full release procedure and external/physical-device acceptance are explicitly authorized. This assignment does not activate production functionality.


## Password benchmark results and selection

Local Node v22.20.0 on Windows, AMD Ryzen 3 3250U, four logical CPUs, 3 GiB visible host RAM. Three sequential samples and six jobs at concurrency two per native profile; sampled RSS includes the Node process. Cold-start/host noise is visible, and these samples do not establish a statistical p95. No intended Render host or production credential was accessed.

| N / r / p | Three derivations (ms) | Six at concurrency two (ms) | Peak process RSS (MiB) | RSS increase (MiB) |
| --- | --- | --- | --- | --- |
| 32768 / 8 / 1 | 322, 224, 194 | 791 | 91 | 65 |
| 32768 / 8 / 3 | 658, 503, 515 | 1997 | 91 | 65 |
| 65536 / 8 / 2 | 846, 867, 756 | 2644 | 155 | 129 |
| 131072 / 8 / 1 | 716, 715, 721 | 2796 | 283 | 257 |

The actual login/session/rehash code path, with synthetic verified accounts in MemoryRepository, measured current logins at **508, 485, 509 ms** and legacy upgrades at **1,028, 1,046, 1,023 ms**. Six logins at concurrency two took **1,914 ms**. Fourteen simultaneous attempts admitted ten and rejected four with explicit 429 busy responses; the admitted work completed in **3,144 ms**. Sampled peak process RSS was **126 MiB**, including the TS loader and in-memory repository. Legacy hashes were upgraded without resetting passwords. This excludes PostgreSQL, full HTTP/Next request overhead and Render.

`N=32768,r=8,p=3` was selected because it meets a listed OWASP scrypt profile with substantially lower memory than the tested 64/128 MiB profiles, while increasing CPU work over the retained historical p1 profile. The application caps two active derivations and eight queued per process; maxmem is 64 MiB per task. Scaling/process count must account for aggregate memory. The native baseline p1 sample is compatibility/comparison evidence, not an acceptable new-hash profile. A deployment-environment latency/memory benchmark remains required before launch; parameters must not be weakened merely to hide overload.

Evidence and repeatable command: `node scripts/password-benchmark.mjs`; ignored `artifacts/security-15a2/authentication-benchmark.log`. The benchmark contains synthetic in-memory records only and has no database/provider connection.

## Exact final validation results

| Validation | Command / harness | Final result |
| --- | --- | --- |
| TypeScript | `node node_modules/typescript/bin/tsc --noEmit` | PASS, zero errors, 16 seconds |
| Strict lint | `node node_modules/eslint/bin/eslint.js . --max-warnings=0` | PASS, zero errors/warnings, 41 seconds |
| Complete application regressions | `node --import tsx --test --test-concurrency=2` with every `tests/*.test.ts` filename explicitly enumerated | **490 passed; 0 failed/cancelled/skipped**, 228 seconds; baseline 471 plus 19 added cases |
| Complete PWA regressions | `node --test tests/pwa-installation.test.mjs` | **38 passed; 0 failed/skipped** |
| Prisma | `node node_modules/prisma/build/index.js validate`, validation-only dummy loopback URL | PASS; schema unchanged |
| Production build | `node node_modules/next/dist/bin/next build --webpack`, isolated sandbox configuration and verification network guard | PASS, Next 16.4.6, 67 seconds; optimized production build, not production configuration acceptance |
| PostgreSQL acceptance | `node scripts/worker-onboarding-postgres.mjs` modes `--privacy`, `--onboarding`, `--website`, `--abuse`, `--quotes`, `--appointments`, `--discovery`, `--dashboard`, `--hardening`; `scripts/flat-fee-postgres.mjs`; `scripts/service-catalog-postgres.mjs` | All passed; final privacy **19**, other suites **177**, total **196 test executions**, zero skips; repeated runs are not additional unique coverage |
| Migration and history | Same fresh PostgreSQL harnesses | All 15 migrations applied; first 14 checksums/15 previous catalog snapshots unchanged; historical financial row hashes preserved; SQL, immutable-table, projection, service and declaration probes passed |
| Browser / HTTP acceptance | Fourteen scripts listed below, each with an owned isolated fixture | **14/14 passed**, all owned fixtures cleaned |
| Responsive accessibility | Browser scripts at 320, 390, 768 and 1280 pixels | **180 axe scans, zero violations**; tested pages reported zero page errors; keyboard/focus/overflow checks passed |
| CSP | Actual production-build Chromium plus installed Next nonce-parser regression | Nonces rotate/match scripts, caller nonce overridden, untrusted inline script blocked, HTML private/no-store, hydration and application interactions pass |
| PWA browser | `node scripts/pwa-browser.mjs` | Real Chromium installability has no errors; responsive issues/console errors empty; iOS and standalone are simulations, not physical-device acceptance |
| Dependency audits | `npm audit --json` and `npm audit --omit=dev --json` | Both exit 0; **0 critical/high/moderate/low/info findings** at this audit snapshot; dependency files unchanged |
| Git diff | `git -c core.safecrlf=false diff --check` | PASS; no staged implementation changes |

The PostgreSQL suite counts are onboarding 42, website 10, abuse 18, quotes 18, appointments 17, discovery 18, dashboard 14, financial hardening 20, flat fee 9, catalog 11, and final location/security 19. They exercise subsets of the application tests against the restricted database, rather than adding 196 new unique definitions. Disposable clusters were loopback-only, independently created with nonce-bound identity/restricted roles, and stopped with owned storage removed. No existing application database was used.

Final browser commands: `node scripts/<name>` for onboarding-browser.mjs, service-catalog-browser.mjs, website-routing-http.mjs, customer-abuse-browser.mjs, free-quotes-browser.mjs, appointments-browser.mjs, discovery-browser.mjs, worker-dashboard-browser.mjs, financial-hardening-browser.mjs, public-experience-browser.mjs, pwa-browser.mjs, current-http-smoke.mjs, http-smoke.mjs, phase3-smoke.mjs. The unchanged legacy smoke assertion passes alongside current HTTP acceptance. The final browser sweep took 392 seconds.

Evidence is retained under ignored `artifacts/security-15a2/`: final-acceptance-results.json, final-validation-results.json, database-results.json, recovery-results.json, database-security-final.log, browser-results.json, browser-evidence/, audit-full.log, audit-production.log and authentication-benchmark.log. Earlier failed logs remain diagnostic history; only the final successful exact-source sweeps support this report. Screenshots are synthetic local browser evidence, not live-provider or physical-device acceptance.

## Final repository and safety review

Branch: `feat/jobfray-rebuild`. HEAD: `c70c90152f1dbf003f187898656f1292d424429d` (proposal documentation checkpoint). Implementation is **53 tracked modifications + 15 new files = 68 paths**, all unstaged/uncommitted. The exact inventory follows. Disk free at final review: **13.68 GiB**, always above the 2 GiB stop threshold.

Credential-pattern review found no real credential in the changed inventory. One matched database URL is an unchanged deliberate fake negative-identity fixture in tests/phase6b-initialize.test.ts, not a live credential; this assignment changes only its migration counts. No environment file, dependency change, build artifact, temporary fixture, Prisma schema or prior migration is included. The accepted catalog snapshot is intentionally version-controlled acceptance evidence. The HTTP smoke file is byte-preserved at 169 CRLF lines and normalized-equivalent to HEAD. Historical migration/catalog prefixes and Prisma checksum remain identical. New SQL LF bytes and Git filtered/unfiltered hashes agree.

No production resource, production database, live Stripe object, provider setting, Checkout/indexing gate, destructive retention job, RF/RFL tree, remote Git branch or deployment was accessed or modified. The only new commit is the separately authorized proposal checkpoint. Implementation is left for review.

## Exact implementation inventory

68 uncommitted paths: 53 previously tracked files modified and 15 new files. The proposal checkpoint is separate and is not counted in this implementation inventory. No package/lockfile, Prisma schema, historical migration, environment file or HTTP smoke file is changed. `scripts/phase6b/baseline.json` is the authorized pinned catalog/SQL acceptance baseline, not a temporary generated build artifact. Browser logs, screenshots, disposable database manifests and measurement output remain ignored under artifacts.

- `app/api/core/route.ts`
- `app/layout.tsx`
- `app/sites/[slug]/page.tsx`
- `components/core/Builder.tsx`
- `components/core/Dashboard.tsx`
- `components/core/Onboarding.tsx`
- `components/core/OperationalConsole.tsx`
- `components/core/PublicGeography.tsx`
- `components/core/RequestForm.tsx`
- `components/core/SiteView.tsx`
- `docs/LOCATION_SECURITY_REMEDIATION.md`
- `docs/RETENTION_APPROVAL_MATRIX.md`
- `lib/core/appointments.ts`
- `lib/core/booking.ts`
- `lib/core/business.ts`
- `lib/core/csp.ts`
- `lib/core/customer-snapshot.ts`
- `lib/core/discovery-contract.ts`
- `lib/core/discovery.ts`
- `lib/core/documents.ts`
- `lib/core/geographic-admission.ts`
- `lib/core/geography-management.ts`
- `lib/core/media.ts`
- `lib/core/model.ts`
- `lib/core/prisma-repository.ts`
- `lib/core/public-geography.ts`
- `lib/core/quotes.ts`
- `lib/core/receipt-capability.ts`
- `lib/core/repository.ts`
- `lib/core/reviews.ts`
- `lib/core/security.ts`
- `lib/domain/public-coverage.ts`
- `lib/integrations/email.ts`
- `next.config.ts`
- `prisma/migrations/20261128000500_public_geography_v2/migration.sql`
- `proxy.ts`
- `scripts/appointments-browser.mjs`
- `scripts/discovery-browser.mjs`
- `scripts/financial-hardening-browser.mjs`
- `scripts/flat-fee-postgres.mjs`
- `scripts/free-quotes-browser.mjs`
- `scripts/onboarding-browser.mjs`
- `scripts/password-benchmark.mjs`
- `scripts/phase3-smoke.mjs`
- `scripts/phase6b/baseline.json`
- `scripts/phase6b/initialize.ts`
- `scripts/public-experience-browser.mjs`
- `scripts/public-geography-http-fixture.mjs`
- `scripts/service-catalog-browser.mjs`
- `scripts/service-catalog-postgres.mjs`
- `scripts/worker-dashboard-browser.mjs`
- `scripts/worker-onboarding-postgres.mjs`
- `tests/appointment-fixtures.ts`
- `tests/core.test.ts`
- `tests/customer-abuse.test.ts`
- `tests/discovery-performance.ts`
- `tests/discovery.test.ts`
- `tests/fee-migration-support.ts`
- `tests/free-quotes.test.ts`
- `tests/geocodio.test.ts`
- `tests/location-security.test.ts`
- `tests/onboarding.test.ts`
- `tests/phase6b-initialize.test.ts`
- `tests/provider-fixtures.ts`
- `tests/public-geography-fixture.ts`
- `tests/schema-compatibility.test.ts`
- `tests/service-catalog.test.ts`
- `tests/website-builder.test.ts`
