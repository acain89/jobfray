# Assignment 15A.1 - Location privacy remediation proposal

**Status: proposal for approval; no production matching-policy change implemented.**

Audit checkpoint: `aa588a81a51b92ee1a2d7ef7ccd03a8ba4ff236a`, `docs: record final engineering release readiness audit`. The exact ten audit paths matched their reviewed SHA-256 inventory, contained only nine test utilities plus release documentation, passed diff validation and credential-pattern checks, and were committed locally. Working tree was clean afterward. Branch remains `feat/jobfray-rebuild`.

## Recommendation and decision

Use **one stable, owner-confirmed public service-area reference per business**, initially a ZIP centroid obtained through the existing Geocodio contract. Give each mobile service an explicitly chosen **public coverage radius** separate from its existing **private maximum operational travel radius**. Public discovery, displayed distance, ordering, pagination, availability qualification and website metadata must use only that public geography.

Retain strict exact-address operational validation server-side. Before public admission is enabled, certify that the entire advertised mobile coverage circle fits inside the private operational circle. Validate that configuration atomically on publication and every relevant location/radius change. Reject private-origin edits that invalidate any active public mobile coverage; do not partially publish different private-dependent readiness thresholds across services. This makes private validation a defense-in-depth check rather than a customer-controlled yes/no test of a hidden circle. An inconsistent configuration makes the whole mobile service temporarily unavailable, independent of the customer's test address.

This deliberately changes the public matching policy and may reduce the advertised area for some workers. It must be approved before coding. A discovery-only patch, hidden coordinates, rounded labels or rate limiting alone is insufficient. Keeping unrestricted truthful anonymous tests against an exact private circle is incompatible with preventing its center from being reconstructed.

### Exact proposed policy, subject to approval

Let:
- `P` = private operating point (never part of public discovery inputs or payloads).
- `A` = explicitly approved public ZIP-centroid reference, shared by the business's mobile services.
- `M_i` = existing private maximum operational radius for service i.
- `R_i` = new owner-selected public coverage radius for service i.
- `d` = existing geodesic `distanceMiles`; no driving-distance or travel-time claim.

Proposed new-mobile admission invariants:

```
d(P, A) + R_i + epsilon <= M_i
epsilon = 0.01 mile (proposed numerical safety margin)
M_i - R_i - epsilon >= U
U = 1 mile (proposed minimum feasible-origin uncertainty reserve)
```

The first inequality guarantees every point in the public circle can pass the original private radius check, by the triangle inequality. The second prevents a public radius approaching a known private maximum from trivially pinning the origin to the public reference. All mobile services share A so their published constraints do not create separate intersecting anchor circles. U is a proposed business/privacy trade-off, **not** a legal rule, a geocoder accuracy claim or a guarantee of real-world anonymity. It needs explicit approval. External knowledge, historical public information and intentional public-area changes can narrow locations further.

| Decision surface | Proposed rule |
| --- | --- |
| Public reference | Worker confirms a public service-area ZIP/city label and its stored, versioned centroid. Do not silently derive/recenter it on every private address edit. A centroid is a service-area reference, not the worker's exact premises. |
| Public mobile coverage | Worker selects R_i; no automatic maximum-fit/clipped coverage mask or radius calculated from the precise private point. Existing M_i remains private and unchanged unless the worker explicitly edits it. |
| Mobile discovery | Qualify against `d(query, A) <= R_i + 5 miles`, retaining the current five-mile **preliminary** tolerance, now centered solely on public geography. Recheck exact customer address before submission/booking. |
| Mobile quote/appointment admission | Exact geocoded customer point must satisfy `d(customer, A) <= R_i` AND the existing strict `d(customer, P) <= M_i`; no five-mile tolerance is added to operational eligibility. Check the whole-service invariant first. |
| Storefront discovery | Keep the current 50-mile search boundary, centered on approved public A instead of private P. Display approximate public area; preserve authorized paid-confirmation disclosure of the actual service location. |
| Combined providers | Evaluate mobile and storefront predicates independently. Only qualifying fulfillment choices are displayed. Storefront qualification does not bypass mobile coverage. Public storefront labels must truthfully describe the approximate premises area; a centroid is not advertised as an exact door location. |
| Distance and default ranking | Distance ascending to public A; deterministic business-ID tie-break and bounded keyset pagination. Keep approximate five-mile display labels. No private-coordinate contribution to rank, cursor or candidate ordering. |
| Search point | Validate and normalize ZIP/geolocation/direct-URL points consistently server-side (proposed two decimal places, matching current browser geolocation rounding). This is normalization, not the privacy defense. |
| Availability | Use calendar, fixed duration/buffers, notice, resource/capacity and public fulfillment eligibility only. No private-origin-dependent travel estimate/filter. Existing authoritative slot checks and holds remain. |
| Invalid/stale geography | Refuse new admission for the entire affected fulfillment/service before customer-specific geography; generic unavailable response and private operator alert. Never selectively reveal the failed private circle. |
| No feasible public circle | Do not widen M_i, auto-book outside it or silently weaken validation. Worker reviews another public reference, a smaller R_i or an explicit operational configuration change. Otherwise mobile admission remains paused. |
| Stable publication | Public geography is explicit/versioned. Ordinary private location edits cannot automatically change the public reference. Relocation/republication requires owner confirmation and privacy review of historical disclosures. |

The proposed U means an operational radius of 1.01 miles or less cannot support a positive public radius under this default. Other short-radius or distant-centroid services may also fail containment. This is an explicit approval point, not a hidden technical restriction. A smaller reserve, different public reference strategy or a separately approved worker-reviewed feasibility workflow is an alternative business decision; none is implemented or assumed here. Existing free websites/confirmed obligations are preserved. Informational-only new publication or manual quote-feasibility workflows would require separate policy approval, rather than bypassing current publication requirements.

A ZIP centroid does not establish that an entire postal ZIP is served. Exact circle membership is checked against the geocoded service address; ZIP-based browsing remains preliminary. Full postal-region coverage would require authoritative boundaries and a different certification rule.

## Root cause and confirmed evidence

The repository already stores approximate `discoveryPoint` separately from the private operating latitude/longitude. Distance ranking often uses the approximate point, but both relational and in-memory eligibility use the private point. Consequently presence/absence and available-fulfillment results depend on private geometry. Repeated boundary queries recover the hidden circle's center; adding a constant five-mile tolerance does not hide that center.

Current public service payloads also include the existing `radiusMiles` configuration. That radius is an operational value, not an independently chosen public-coverage declaration. Historical `addressPublic=true` projection paths can additionally use the exact point for distance/rank; a cursor encodes full-precision rank even when the visible label is rounded.

Source evidence:
- `app/find/page.tsx:26`: parses direct latitude/longitude URL input without the browser's rounding constraint.
- `lib/core/discovery.ts:16` and `:31`: private-coordinate SQL eligibility; mobile radius + 5 or storefront 50 miles.
- `lib/core/discovery-contract.ts:33` and `:36`: equivalent private-circle predicate.
- `lib/core/discovery-contract.ts:21`: reversible cursor includes full numeric rank.
- `lib/core/business.ts:255`: fallback can use the exact business point when legacy addressPublic is true.
- `prisma/migrations/20261127000200_service_catalog_v2/migration.sql:85`: the historical projection has the corresponding addressPublic branch. This migration is preserved, not edited.
- `lib/core/quotes.ts:29-33`: geocoding and private-radius rejection precede successful-quote reservation limits.
- `lib/core/booking.ts:100-116`: private radius is evaluated before scheduling/capacity/provider creation.

Prior bounded reproduction: 133 in-memory matcher calls inferred a synthetic configured point to within 0.005 metres; no network, database connection or real location was involved. This is mathematical reconstruction of a test value, not real-world geocoding accuracy. Evidence remains under `artifacts/release-15a/privacy-inference.*`.

New cross-interface diagnostic: `artifacts/location-15a1/interfaces.ts` / `.json` / `.log`, invoking actual current core services in an in-memory synthetic fixture with a mocked geocoder and blocked networking:
- Inside/outside mobile booking probes produce different failures (scheduling versus private-radius rejection), without creating a request, allocation or payment.
- Quote probes produce different failures (private photo authorization versus private-radius rejection). Three rejected out-of-area probes create no successful-quote per-worker rate bucket.
- Pricing preview is address-independent and does not geocode; slots are unchanged when only the private point changes and calendar configuration is held fixed.
- Normal public-reference rank remains stable; the legacy private-reference rank changes with the hidden point.
- Public business DTO omits coordinate fields but includes the current radius configuration.
- Zero network requests, external database connections, quote/request/allocation creations or payment creations.

These diagnostics run after normal anonymous-admission preconditions in core code. They do not demonstrate a Turnstile, CSRF or trusted-ingress bypass. Actual API routes retain per-IP/per-operation limits. Those controls limit cost and pace; they do not remove the geographic signal. No production location probing was performed.

## Interface inventory

| Interface | Current geographic signal | Current protection / assessment | Proposed disposition |
| --- | --- | --- | --- |
| `/find` ZIP/geolocation/direct-coordinate searches, filters and pages | Mobile and storefront result membership and fulfillment selection depend on private P | Anonymous, trusted-ingress IP limit 60/minute; private-center oracle reproduced | Public A/R-only qualification; SQL and fallback share policy |
| Public result distance | Normal private-address path uses discoveryPoint; visible distance rounds to five miles | Label rounding does not protect the separate membership predicate | Always derive from approved public A; qualify as approximate |
| Result order, cursor and pagination | Rank is precise to the selected projection point; old addressPublic path can select P | Base64 is not encryption; normal public A is safe to disclose intentionally | No P/legacy flag fallback; exact rank may reference public A only |
| `available=1`, next-available indicators | Inherits private geography prefilter; scheduler itself uses fixed calendar/resource rules | A removed result or fulfillment remains a geography signal | Public area filter plus scheduling; no origin-distance-dependent calendar decisions |
| Individual worker website / `/sites/[slug]` / tenant root | City/ZIP and service radius visible; direct coordinate/address fields omitted | Slug/status/publication guards; current ZIP is tied to profile location | Explicit public label/reference and R_i; do not serialize private M_i/P |
| Public request/quote forms and RSC (`/request/[slug]/[offeringId]`) | Receive `publishedSite` and full public offering configuration, including current radius | No direct private coordinate fields; current radius is exposed | Use a dedicated public-service DTO with R_i, never full private operational configuration |
| Public website metadata / JSON-LD / previews | Business description, canonical URL, city areaServed; no coordinate or street-address structured data | Direct leakage not found in these templates; user text/images still a moderation risk | Public-geography-safe serializer only; preserve no private geo fields in HTML/RSC/metadata |
| `GET /api/core?op=slots` | Calendar eligibility by offering/fulfillment/date; no customer address input or private distance calculation | Public, bounded IP checks; can reveal expected appointment availability | Retain calendar behavior; avoid introducing precise-origin travel calculations |
| `POST ... op=review` | Pricing/schedule preview; address not geocoded or radius-tested | CSRF, canonical browser identity/rate checks; not proof of serviceability | Keep review advisory; never treat it as geographical authorization |
| `POST ... op=quote-submit` | Exact supplied address accepted/rejected against P/M_i; differing validation paths | Capability, managed bot check, global API limits; successful quote limits apply later | Count all address attempts before geocoding; public coverage admission and invariant-backed exact private guard |
| `POST ... op=checkout`, direct retries | Exact supplied address rejected before later scheduling/hold/provider stages | Capability, browser/IP budgets, bot check, idempotency and Checkout gate | Same public area policy and strict private guard; no address-specific private-geometry outcome |
| `quote-slots` | Availability for a capability-bound quote; no arbitrary address input | Quote-specific capability/state/expiry | Reuse public-safe calendar and fixed stored quote address |
| `quote-convert` | Rechecks mobile geography through common checkout | Quote capability, immutable contact address, bot and financial gates; still affected through initial submission | Bind accepted coverage version/address; preserve retry and no-extra-quote-charge rules |
| Request-capability issuance / quote uploads | No radius check themselves | Browser/business scope, expiry, upload authorization | Keep scope; cannot become a coordinate/distance lookup or location-identity proof |
| Confirmation/quote receipt/calendar | Authorized paid appointment may disclose service address; not an arbitrary point-query interface | Record-scoped bearer capability; mobile worker origin not a customer job address | Preserve authorized service-location disclosure; never add private operating P/M_i to public receipt DTOs |
| Worker rescheduling/settings | Can use private origin and stored job address | Independently authenticated owner; not a public address-probing API | Keep strict private validation; atomically revalidate coverage when settings change |
| QR/sharing/notification links | Canonical business or protected record URLs, no origin coordinates | Media pixels/text may voluntarily reveal a place | Preserve canonical URLs; manual image/content moderation remains |
| Owner/admin/acceptance APIs | May access legitimate private operational data | Worker/admin/acceptance authentication, authorization and ingress | Remain private; do not reuse as an anonymous geography endpoint |

No direct coordinate/precise-address structured-data leak was found in the current public templates. That fact does not negate the confirmed inference routes or guarantee that uploaded images, business names and external records cannot reveal a location.

## Options compared

| Option | Privacy | Search accuracy / false results | Booking reliability | Performance | Complexity / DB compatibility |
| --- | --- | --- | --- | --- | --- |
| Hide fields, round distance, add limits | Poor: existing private-circle outcomes remain | Existing nominal accuracy; no structural privacy change | Existing behavior | Low cost | Small change, insufficient |
| Change discovery to ZIP centroid but retain current quote/checkout outcomes | Partial only: moves the oracle to address submissions; legacy rank must still be fixed | Coarse browsing, final exact check | Retains exact check, but observable rejection leaks | Low cost; existing indexes | Low, but not a complete remediation |
| Compute public cell/ZIP masks automatically from private radius | Quantized inference remains; repeated cell-boundary/coverage information can constrain the private center | Cell boundary false positives/negatives | Needs exact final checks | Good if bounded/indexed | Medium; no claim that rasterization alone prevents reconstruction |
| Owner-approved whole ZIP/cell sets with complete-area certification | Strong separation if zones are independent public choices and all are serviceable | Can over/under-include edge areas; ZIP centroid is not a polygon | Reliable only with full-region containment proof | Good with proper geometry/indexes | Higher: authoritative boundaries/updates/licensing, geometric validation and extra projections; not simplest current architecture |
| **Owner-approved public anchor/circles + containment certification** | **Strong structural separation for fixed public policy; private coordinates do not control query outcomes** | Preliminary ZIP matches can be false positive/negative; conservative public coverage excludes some otherwise serviceable fringe | Exact private constraint preserved; no payment before successful eligibility/capacity validation | Existing geodesic/index infrastructure; constant owner-write validation per service | **Medium; reuse current fields/projections, add versioned contracts and migration, no new polygon provider/dependency** |
| Worker-mediated feasibility for every uncertain address | Avoids an automatic exact-radius oracle only if responses themselves do not reproduce it | Slower/less deterministic for customers | Worker may review every case; must still validate before payment | Human operational cost | High workflow change; would alter current instant booking/free quote admission; not proposed silently |

Recommendation: the public anchor/circle option is the smallest coherent design that preserves exact operational limits across discovery and submission. The conservative coverage trade-off and proposed U/epsilon require approval. If full current private-circle coverage must remain instantly testable by arbitrary anonymous callers, this privacy objective cannot be honestly guaranteed.

## Expected customer and worker experience

Customers still browse freely with ZIP fallback and optional location permission. Results say approximate distance/service area; a preliminary match is not a guaranteed exact-address booking. Fixed/estimated services remain directly bookable within the approved public coverage area. Free quotes remain free; successful quote admission and booking use one geographic policy. No customer account, email/SMS verification, worker payment, Stripe Connect or new fee is proposed. Invalid addresses/known public-area misses get concise messages; private-invariant failures show service-wide unavailability and create an internal alert.

Workers review two clearly labeled concepts in the existing location/settings experience: private operating information and the public area customers can search/book. Default suggestions can reuse an already displayed ZIP only as an unconfirmed suggestion; no private edit automatically publishes it. They select public per-service coverage and see what customers will see. They are never silently committed to a longer drive. A radius/anchor failing certification remains draft/paused for new mobile admission. Existing confirmed appointments, financial facts, subdomains and authorized post-booking contact/location disclosures remain intact.

## Operational admission and abuse protection proposal

1. Reuse anonymous browser identity, CSRF, canonical-host rules, trusted IP, request capabilities, Turnstile and existing booking/quote limits. No unverified phone/email is an authenticated identity or an independent permanent denial key.
2. Add one shared precise-address-attempt budget across quote/checkout/retry/conversion entry paths, charged atomically **before geocoding and all geography failures**. Proposed defaults for approval: five distinct normalized addresses per browser/business per rolling 24 hours; twenty per browser platform-wide; one hundred per trusted IP platform-wide. Existing success-count quote caps and failed-challenge/booking caps stay in force. Shared-IP false positives need support/retry handling; these numbers are cost/abuse controls, not the privacy proof.
3. Exact replay of the same normalized address and scope can reuse a short-lived, server-issued eligibility proof (proposed ten minutes) instead of consuming another distinct-address attempt. Bind business, offering, fulfillment, normalized-address keyed hash, browser, geographic revision and expiry. Do not put raw addresses or capabilities in URLs/logs. Reuse scoped token/operation persistence and purpose-separated signing/hashing, not a new customer account. This proof is not authority to read private bookings/quotes. It only caches an address-bound eligibility fact; new submissions still require a fresh valid single-use Turnstile token, except already-authorized exact idempotent replays under the existing contracts. Ten minutes is an operational validity proposal, not approval of a data-deletion schedule.
4. Validate complete coverage readiness independently of the submitted point. A failed invariant must not produce different acceptance for different customer addresses. Reject inconsistent edits before publication; unexpected corrupt/stale configuration pauses new mobile admission uniformly for the business and alerts the owner/administrator, rather than exposing per-address private boundaries. Validate public-zone membership, then keep the existing strict private check before quote acceptance/capacity/payment; valid certified coverage makes that check consistently pass for points within the public zone.
5. Stale proof, address edit, offering revision or configuration race invalidates the proof and revalidates safely. Quote conversion uses its immutable stored address; no arbitrary address substitution. Slot calendars remain advisory and no capacity is held by a geography check.
6. Generic messages alone are insufficient: created quote/hold/Checkout existence is observable. Privacy must hold for outcomes and records, not just wording/status codes. Provider/geocoding failures remain fail-closed, with no fallback accepting an unverified address.

## Contract, schema and migration implications

Proposed typed additions (names illustrative until approved): business `publicGeography` with policy version, public ZIP/label, persisted public anchor/reference revision and owner confirmation timestamp; per-mobile-service `publicCoverageRadiusMiles`; private existing latitude/longitude/address/radius remain operational. A server-owned geography certification revision binds only relevant geography/fulfillment configuration, not unrelated website autosaves. Owner authorization must precede geocoding; server-confirmed public references come from ZIP lookup, never client coordinates. Private-origin/radius edits and all active mobile certifications commit atomically. Do not publish unsigned/raw coordinate hashes, private distances or remaining-radius hints. Never trust client-submitted coordinates, a certification flag or a coverage hash as authority.

The existing Jf JSON-document architecture and directory latitude/longitude columns can be reused. Prefer adding versioned document contracts and storing the geography policy version in the directory projection document, with a partial/expression index if measured plans justify it. No new business/account system or financial table is needed. A dedicated typed projection column is an alternative only if query plans/Prisma contracts require it; it would require an additive Prisma field and corresponding migration, not an ad hoc SQL-only mismatch.

A **new fifteenth migration** would update projection functions/checks so active directory coordinates come only from confirmed public geography, never P or addressPublic. It would rebuild only derived directory rows and mark/exclude unconfirmed legacy geography. Preserve all fourteen applied migrations, financial/audit records and immutable snapshots. Append the database acceptance baseline/checksums/catalog boundary and validate clean installs/upgrades on disposable PostgreSQL. No migration is generated or applied in this assignment.

Legacy business documents remain readable. Owner confirmation is required before new-policy admission; do not silently recenter/relabel a private address or convert M_i into R_i. Keep existing canonical websites reachable. Pause unreviewed new mobile submissions/bookings rather than changing historical terms. Existing confirmed appointments, in-flight paid outcomes/refund obligations and immutable accepted quotes must retain their recorded facts. Proposed cutover: a legacy unpaid quote must not bypass new geography to create a new hold. Resume conversion only after coverage is confirmed and its fixed stored address qualifies under the approved new policy; otherwise pause admission with clear unchanged terms/expiry information and operator review. Already-issued Checkout holds/payment outcomes continue their original financial reconciliation and refund/remediation path. No automatic decline/deletion, second Checkout or unapproved refund is introduced. Legacy rescheduling uses authorized stored booking facts and strict validation, not a public probing endpoint.

All public serializers must stop exposing the private operational radius in new payloads. Historical snapshots are not rewritten; customer-facing projections must distinguish public coverage from private operational facts. Prefer recording an immutable geography-admission fact in the existing operation/request infrastructure, with the public policy revision referenced by the request. A new financial-snapshot shape is not inherently required. If a snapshot extension is later justified, review its versioned validators/SQL guards explicitly; never rewrite historical snapshots or embed P in public documents.

No production configuration, DNS, provider account, fee, gate, dependency, schema or migration changes have been made here.

## Residual limitations

- Public service areas, approximate labels, websites/photos, business names, storefront disclosure after payment and external records can reveal intentional or incidental location information. This is not a promise of anonymity or comprehensive image screening.
- A confirmed public anchor may be reconstructable from public ranks/cursors; that anchor is intentionally public and must not equal a secretly copied precise origin. ZIPs can be small or unusual; owner review and broader-area choices matter.
- The proposed uncertainty reserve is a safeguard against degenerate coverage, not a quantified protection against all external information, multiple businesses or historical public-area changes. Relocations and public-anchor changes require explicit review; previously disclosed information cannot be recalled.
- Random per-request noise is not recommended: repeated measurements can average it away, and it creates inconsistent booking expectations. Stable coarse references are auditable and deterministic.
- Exact customer address validation is still needed and sends the address to the approved geocoder; privacy/provider/retention decisions remain separate. Do not cache or log unnecessary private provider payloads.
- Conservative coverage can omit serviceable fringe locations. ZIP searches can miss a geographically large ZIP's edge or include an out-of-circle address. Optional geolocation and final exact public-zone checks help; do not advertise guaranteed ZIP-wide service.
- Bot/cookie/IP controls are fallible; resetting browsers and distributed requests are possible. Structural private-point independence must remain valid even for legitimate callers with many valid challenges.

## Regression and adversarial acceptance plan after approval

1. Formal noninterference fixtures: change only private P/M_i within valid certification while holding A/R/public content/calendars fixed. Public result IDs, fulfillment flags, distances, order, cursor/page boundaries, availability labels, metadata and errors must remain identical.
2. Run the existing 133-query boundary attack against mobile and storefront discovery, raw high-precision URLs, ZIP searches, filter combinations and pagination. It may recover public coverage/reference, but must not distinguish which valid private-origin variant generated otherwise identical public responses. Do not assert that a guessed public reference can never coincide with a test origin by chance; the required property is indistinguishability across hidden variants, not a single-fixture distance score. Include legacy addressPublic=true, missing/stale public projections and normal private-address records.
3. Probe all cross-interface combinations: quote submit, checkout/retry, quote conversion/slots, price preview, direct slots and malformed photo/schedule inputs. Different validation stages must not restore a private-circle oracle. Confirm all failed probes consume the shared attempt budget; identical scoped retries stay idempotent.
4. Exact operational safety: test points on/inside/outside the public coverage circle and private limit; prove no successful quote/hold/Checkout can exceed M_i. Invalid certification must disable the whole service independent of probe address. Test geocoder ambiguity/failure, floating/geodesic edges and maximum-radius cases.
5. Concurrency: race origin/radius/public-area edits, publication, eligibility proof issuance and Checkout. Validate tenant locks/revisions; reject stale proofs; preserve confirmed appointments and original capacity on failure. No extra fee or duplicate payment.
6. Historical compatibility: all fourteen old checksums and old financial hashes remain; test existing paid quote/fee-policy readers, active holds, issued quote links, confirmed appointments and worker-only rescheduling. No automatic record rewrite or new customer privilege.
7. Native PostgreSQL parity: same synthetic cases against pure contracts and indexed SQL; inspect projection/check/index plans. Repeat 100/1,000/10,000-business scale checks with the new public policy, bounded queries and no private fallback.
8. HTTP/browser: actual local direct API calls with valid mocked bot tokens and synthetic geocoding, plus spoofed/expired/replayed proofs and cross-business attempts. Check private values absent from HTML/RSC/API/JSON-LD/cursors/logs and media metadata; no claim of pixel-content screening.
9. Existing safety suite: full TypeScript, strict lint, application/PWA regressions, schema validation, production build, owned disposable PostgreSQL, HTTP/browser/accessibility tests and dependency audits. No production/provider acceptance is implied by mocks.

### Related authorization/provider-cost ordering

`app/api/core/route.ts:146-147` currently geocodes save-profile input before `saveProfile` performs its session/owner check. The mutation ultimately requires authentication, and this path is not evidence of a private-worker-point oracle, but it should not spend provider requests for unauthorized callers. The future geography implementation should authorize worker scope before owner-side geocoding. This is a source-identified admission/cost concern; no live provider call or application fix was made here.

## Separate review extracts from the checkpointed audit

The following extracts retain the audit's facts/proposals. They are not accepted or implemented by this location proposal.

### Password work-factor finding - exact audit extract

Actual implementation: salted scrypt, N=32768 (2^15), r=8, p=1; at most two concurrent hashing tasks and a bounded queue. The existing approved minimum eight characters/one ASCII capital/one number is unchanged. Current official [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt) lists N=2^15/r=8/**p=3** at this memory level (or its other CPU/memory trade-off profiles). The current p=1 profile is below those listed recommendations. This concerns offline guessing resistance if hashes are obtained; it is not evidence that hashes leaked or authentication can be bypassed.

Before public launch, review and benchmark a compatible work factor under the actual hosting memory/concurrency budget. Any implementation must version the hash contract or otherwise preserve old verification, ownership-bound registration tokens, recovery, session revocation and enumeration protections; do not simply change verification constants and lock out users. No algorithm/dependency/password-policy change or credential rewrite is made in this audit. The source finding and security review requirement remain open.

### CSP exception

Exact audit row:

| SEC-03 REQUIRED BEFORE PUBLIC LAUNCH | `next.config.ts` retains script/style `unsafe-inline`; base/object/frame/script-attribute restrictions help but do not establish nonce-only CSP | Owner/security review must explicitly accept the residual risk or authorize separately tested rendering/CSP hardening; not silently accepted here |

The audit records retained script/style `unsafe-inline` allowances. Current exact relevant directives are `script-src-attr 'none'`, `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com`, and `style-src 'self' 'unsafe-inline'`. The policy also includes `base-uri 'none'`, `object-src 'none'` and `frame-ancestors 'none'`. It is not a nonce-only policy. Removal requires separately tested Next rendering/Turnstile/PWA/theme compatibility; the owner has not accepted the exception through this proposal.

### Receipt-capability exception

Exact audit row:

| SEC-04 REQUIRED BEFORE PUBLIC LAUNCH | `BookingService.confirmationToken` derives a reusable historical bearer capability; 180-day cookie lifetime is not token expiry/revocation | Approve receipt access/revocation/incident policy or authorize a compatible implementation; protect links and historical key rotation. Do not call it universally expiring |

The audit records reusable historical booking bearer capabilities with no universal token expiry/revocation, despite a 180-day browser-cookie lifetime. `BookingService.confirmationToken` derives HMAC material from the request ID; `confirmation` looks up its stored hash without an age check. Source clarification: retiring an old derivation key alone should not be assumed to revoke an already issued raw token whose stored hash still matches. Preserve legitimate historical receipt/refund access while reviewing an explicit expiry/revocation/incident design. Quote and review capability lifetimes are separate and do not fix booking receipts. No receipt behavior is changed here.

### Proposed retention periods - exact audit extract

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

## Approval requested

Approve or amend the public-anchor/public-coverage separation, containment invariants, proposed one-mile uncertainty reserve and 0.01-mile margin, shared address-attempt defaults and ten-minute proof, plus the legacy admission/publication transition. The reserve, new worker choices and handling of very short-radius services are explicit policy decisions. Password work factor, CSP, receipts and retention remain separate review items. Implementation, migrations and production acceptance must wait for approval.

Only this proposal is left uncommitted after the audit checkpoint; synthetic diagnostics are ignored artifacts. No application code, schema/migration, production resource, Checkout/indexing setting, RF/RFL resource or remote Git branch changed.
