# Local service discovery ? Assignment 11

## Checkpoint and scope

Assignment 10 was reviewed against its exact 48-file inventory, final source hashes, migration/catalog preservation evidence and credential/artifact checks. Local checkpoint: `f20ba9004d9598f7f007db54dd9add7327276a9e`, `feat: complete appointment booking and lifecycle management`. The intentional `/how-it-works` smoke assertion correction is included; its established CRLF working-copy convention remains unchanged. The checkpoint was clean before this assignment began.

This assignment changes discovery only, apart from extracting the existing appointment slot generator for shared read-only availability calculations. No financial calculations, Checkout/refund contracts, authentication policies, provider configuration, release gates, dependencies, Prisma schema or migrations change. Assignment 11 remains uncommitted.

## Customer interface

`/find` presents service/business search, five-digit ZIP input and optional click-initiated browser geolocation. Without a location it asks for a ZIP or optional location permission, rather than listing geographically unqualified results. Browsing requires no customer account, contact information or Turnstile challenge. Existing trusted-edge search rate limits remain.

Compact optional filters cover mobile/storefront fulfillment, appointments within the next 14 days, independently self-reported licensing and independently self-reported insurance. Not applicable never qualifies as a positive declaration. Invalid ZIP/location/filter input is rejected. Permission denial retains a usable ZIP fallback. Provider/database failures never fall back to geographically unqualified results. Empty results invite a different service, ZIP or fewer filters.

Cards show business name, approximate distance/city, up to three matching services with fixed prices, clearly estimated ranges or free-quote requirements, eligible fulfillment methods, genuine calculated availability when practical, positive self-reported declarations, and the first approved published gallery asset when present. Additional matching services are counted, not duplicated as businesses. No arbitrary catalog-size limit is introduced. Existing payment disclosures remain accessible; no service amount is collected by JobFray. No ratings or review counts are invented because genuine verified-review aggregation is not implemented.

View Website uses the canonical `business.jobfray.com` URL, retaining existing localhost `/sites/slug` sandbox behavior. Search criteria are passed through an explicit relative-query allowlist; no external return URL is accepted. Geolocation values included in browser URLs are rounded to two decimals. A quiet discovery-return link appears on the business website beside the preserved JobFray attribution, outside booking/quote forms and absent from the builder preview. No popups or competing-worker recommendations are added.

## Matching, geography and ranking

Terms are NFKC-normalized, case-normalized and tokenized, with at most 12 words. Every term must match published business name, category, service name or service description. Substring matching supports partial words. A small deterministic terminology dictionary covers haircut/barber, lawn/mowing/gardening, cleaning, plumbing and electrical variants. It is not semantic/AI search and does not promise exhaustive synonym coverage.

Only directory-opted-in, published businesses with published content and active SERVICE configurations qualify. Draft, suspended, opted-out, retired Rental/Reservation-only and unmatched businesses are excluded. One business appears once even when several services match.

Each service and fulfillment method is evaluated independently. Mobile preliminary eligibility uses the internally stored operating point and the selected service radius plus the existing five-mile location-estimation allowance. Storefront search uses a 50-mile boundary. A combined provider exposes only methods that qualify for that particular service and location. Exact mobile addresses remain subject to the existing quote/booking address-level validation. ZIP and rounded browser positions are preliminary, never an address-level service guarantee.

Ranking uses the existing public discovery location (a ZIP centroid for private operating locations), ascending geographic distance and immutable business ID for deterministic ties. Distances shown are rounded to five-mile increments. SQL earth-distance and JavaScript Haversine calculations use the same 3958.7613-mile Earth radius. The geographic index uses monotonic chord distance for nearest-neighbor ordering, preserving great-circle distance order. Availability, fees, service prices and business financial value never influence ranking. Public ordering is approximate location ordering, not a disclosure of the private operating point.

Twenty-result pages use distance/ID seek cursors bound to all effective criteria. Changing criteria invalidates a cursor. Stable ordering/pagination applies to unchanged records and criteria; live availability or publication changes may legitimately change eligibility. Cursor data grants no authorization to private records.

## Availability and resource bounds

Booking and discovery reuse `eligibleSlots`, including actual business-local hours, exceptions, blocked intervals, minimum notice, service duration, buffers, DST ambiguity handling, shared resource capacity, active holds and confirmed original/replacement appointment allocations. Expired holds and released allocations do not consume capacity. No search reserves an appointment.

Production loads relational candidates in batches of 40, with a maximum of five batches, retaining at most 20 public businesses. Resource data and both allocation tables are fetched in batches, not once per business. Each allocation-table query is bounded at 10,001 rows and fails closed above 10,000. Candidate scans and slot probes are explicitly bounded. At most 6,000 slot probes and 24,000 cached local-time conversions are allowed per search. The cache is request-local and keyed by time zone, local time and DST ambiguity; it carries no authorization or public data.

Past starts are discarded before expensive discovery-only validation. Optional availability indicators are omitted if their work budget is exhausted. A requested availability filter fails with a refinement/retry message instead of treating unknown availability as false or returning unverified matches. Very dense/fully booked searches can therefore require a more specific query. The isolated file/memory adapters scan fixed-size pages and retain a bounded top-20 list; production uses indexed PostgreSQL, not that fallback.

## Privacy and historical integrity

Only the explicit `DirectoryRow` DTO reaches HTML/RSC consumers. Private business/account documents, exact operating/discovery coordinates, addresses, phone/email, resource IDs, allocations, customer details and quote/booking records stay server-side. Private base coordinates are used for eligibility but not returned. Display distance/cursors use the public approximate discovery point. Gallery links use the existing protected media route; raw storage credentials or provider asset URLs are never returned.

Existing anonymous browser identification, Turnstile submission checks, blocking, free quotes, canonical subdomains, licensing/insurance contracts, tenant authorization, original/rescheduled capacity, versioned 300-cent booking fees and historical payment/refund snapshots remain intact. No live providers or production databases are used in acceptance. No assertion is made about image-contact moderation, real-device push or production-scale performance.

## Schema and indexes

No schema or migration is needed. Existing directory projections, tenant/resource indexes and geographic GiST index are reused. Current business state and active service documents are joined server-side so business-name matching and declaration filtering do not require destructive projection rewrites. Query plans and measured candidate/batched-read counts are retained with local benchmark evidence. The existing trigram index is not claimed to optimize every normalized multi-term substring predicate; unmatched broad text searches may still inspect many geographically bounded candidates. Larger production workloads require production-shaped plan/latency observation before making an SLA claim.

## Acceptance evidence

## Final validation

| Command/check | Final result |
| --- | --- |
| `npm run typecheck` | PASS; zero errors |
| `npm run lint` | PASS; zero errors and warnings |
| `npm test` | 429 passed; zero failed, cancelled or skipped. All 411 baseline cases retained; 18 discovery cases added. |
| `npm run schema:validate` | PASS with non-listening dummy loopback URL |
| `node scripts/worker-onboarding-postgres.mjs --discovery` | 18 passed, zero failed/skipped; fresh PostgreSQL 17; all 12 committed migrations applied, historical hashes/catalog boundaries preserved and schema compatibility checked |
| `npm run build` | PASS; Next.js 16.4.6 production webpack build and TypeScript phase |
| `node scripts/http-smoke.mjs` | PASS; current/legacy routes, canonical metadata, escaped filters, ingress/spoof rejection, health, robots/noindex, fees and protected routes |
| `node scripts/phase3-smoke.mjs` | PASS; real local HTTP auth/CSRF, onboarding, publication, discovery privacy, QR/upload and idempotent mocked booking/payment/confirmation/calendar compatibility |
| `node --test tests/pwa-installation.test.mjs` | 38 passed; zero failures/skips |
| `node scripts/discovery-browser.mjs` | PASS without authentication cookies; 20 actual Chromium WCAG 2A/AA/2.1AA scans at 320/390/768/1280 px, zero violations/overflow/page errors; Tab/Enter navigation, open filters, granted/denied mocked geolocation, edited search/filter preservation, all three prices, privacy, invalid/empty states, sandbox canonical links and search return |
| `git diff --check` | PASS |

The application smoke targets its uniquely named synthetic business, retaining its published-result/privacy assertions without depending on unrelated sandbox records occupying the first page. The branding regression updates only two approved labels; query-name, option and disclosure assertions remain. No assertions or original coverage were removed. The benchmark fixture timeout is 15 minutes instead of four, accommodating setup of 10,000 providers without relaxing isolation or assertions. Transient parallel-host startup/migrator failures passed on sequential rerun; no production behavior was changed to address them.

## Measured local performance

Fresh loopback PostgreSQL 17; restricted application role; independently verified nonce/cluster identity; post-load owned-schema ANALYZE; one warmup, then three samples per population. Each seeded business has two services, varied mobile/storefront/both fulfillment and different radii. About 25% of locations are nearby and 75% geographically dispersed. A separate source business fixture exists in addition to each stated seeded population and is excluded by the text criterion.

| Seeded businesses | Services | Three lookup times (ms) | Median (ms) | Application SQL data requests | Public DTO bytes |
| ---: | ---: | --- | ---: | ---: | ---: |
| 100 | 200 | 143.17, 281.76, 140.62 | 143.17 | 4 | 13,495 |
| 1,000 | 2,000 | 161.91, 143.75, 202.45 | 161.91 | 4 | 13,379 |
| 10,000 | 20,000 | 406.97, 518.30, 242.70 | 406.97 | 4 | 13,242 |

Actual EXPLAIN ANALYZE plans at all three sizes use `JfDirectory_geographic_idx`, `JfBusiness_pkey` and `JfOffering_businessId_id_key`. Candidate SQL execution was 27.797 / 63.568 / 109.827 ms. Evidence: `artifacts/discovery-11/performance.json` and `query-plan-100.json`, `query-plan-1000.json`, `query-plan-10000.json`. The initial unoptimized 10,000-business median was about 10.2 seconds, retained in `performance-before.json`; the final run includes nearest-neighbor ordering, request-local temporal caching and controlled post-load statistics.

Measurements include directory batching, public projection and scheduling evaluation. They exclude ZIP-provider calls, HTTP/SSR/assets, cold startup, internet latency and production concurrency. Public DTO size is not full HTML/RSC or JavaScript download size. Scale-fixture calendars are unoccupied; blocked, held/expired, capacity and replacement-interval behavior is covered separately by regression tests. Three warm samples are not a production percentile or SLA. Pagination/order/deduplication/private-field assertions ran at every size. No per-business application SQL request is made.

## Cleanup, screenshots and remaining limitations

The nonce/ownership-verified cluster was stopped and temporary storage removed. The restricted role was checked non-superuser, without role/database creation rights. No existing database was selected. No production data, live provider/Stripe operations, infrastructure, environment settings, RF/RFL files or remote branches changed. Maintenance, Checkout/indexing restrictions and PWA allowlists remain intact.

Actual local screenshots with synthetic listings:

- `C:\Users\acain\.codex\worktrees\jobfray-rebuild\artifacts\discovery-11\browser\discovery-390.png`
- `C:\Users\acain\.codex\worktrees\jobfray-rebuild\artifacts\discovery-11\browser\discovery-1280.png`

No local acceptance blocker remains. Geographic eligibility is preliminary; availability is advisory and rechecked during booking. Historical private-location records without a usable projected discovery point remain excluded until an authorized profile update/backfill, if any such records exist; production data was not inspected. No live provider, physical-device, DNS, production-load or activation verification is claimed. Verified-review aggregation, image-content moderation and existing independent release requirements are not added or relaxed.

## Exact changed-file inventory ? 19 paths

- `app/find/page.tsx`
- `app/globals.css`
- `components/core/DiscoveryReturn.tsx`
- `components/core/LocateButton.tsx`
- `components/core/SiteView.tsx`
- `docs/LOCAL_SERVICE_DISCOVERY.md`
- `lib/core/availability.ts`
- `lib/core/booking.ts`
- `lib/core/business.ts`
- `lib/core/discovery-availability.ts`
- `lib/core/discovery-contract.ts`
- `lib/core/discovery.ts`
- `lib/domain/discovery-navigation.ts`
- `scripts/discovery-browser.mjs`
- `scripts/phase3-smoke.mjs`
- `scripts/worker-onboarding-postgres.mjs`
- `tests/branding.test.ts`
- `tests/discovery-performance.ts`
- `tests/discovery.test.ts`

Branch: `feat/jobfray-rebuild`. HEAD: `f20ba9004d9598f7f007db54dd9add7327276a9e`. All 19 Assignment 11 paths remain unstaged/uncommitted; the index is empty. No dependency, environment, Prisma schema or migration files changed. The HTTP smoke file is unchanged here, normalized-equivalent to HEAD and retains all 169 CRLF endings. Final observed free storage: 12.889 GiB, above the 2 GiB stop threshold.
