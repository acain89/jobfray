# Website builder and canonical subdomains - Assignment 7

## Checkpoint

Assignment 6 was reviewed against its exact 34-file inventory, stored validation
logs, migration/catalog prefix, privacy/authorization contracts and artifact safety.
Local checkpoint: `679c9ba604c4101e5ca570185ba758cd935680c3`
(`feat: streamline independent worker onboarding`). Only those 34 files were
committed. The normalized-equivalent HTTP smoke discrepancy was excluded.

## Builder and public website

The existing fixed single-page designer, three ten-color reels, three button styles,
five lettering styles, live responsive preview, DraftSaver revision/CAS autosave,
image gallery and genuine-testimonial confirmation are retained. No HTML/script/CSS
or layout extension contract was added. Server text lengths, media ownership,
decoding/pixel/byte limits and image metadata stripping remain in place. Existing
contrast regression checks every reel pairing; the website now wraps long words.

Public services retain fixed, estimated and quote-required prices. Fulfillment,
mobile radius and appointment duration are visible; live slot availability remains
in the existing booking experience. Quotes are explicitly unavailable and the
existing server fee guard rejects quote-only Checkout. The 300-cent booking fee
and all historical financial snapshots remain unchanged. Empty gallery/testimonial
sections are omitted. Positive declarations retain self-reported qualification.
A small Powered by JobFray attribution links to `/for-businesses`.

## Names, routing and sharing

`lib/domain/website.ts` owns normalization, availability reservations, host parsing
and website URL generation. New names normalize to lowercase, have 3-40 DNS-safe
characters, reject punycode/brand/infrastructure/obvious impersonation labels and
use existing atomic slug locks, serializable transactions and database uniqueness.
Availability checks are advisory; the mutation rechecks ownership/collisions.
Existing valid historical names are not renamed when additional reservations are
introduced. A persisted published snapshot makes a name immutable through normal
profile controls, even after unpublish. No custom-domain field/import route exists;
unknown profile keys are rejected. No schema/migration is needed.

Production canonical website URLs are always `https://<slug>.jobfray.com`.
Canonical metadata, JSON-LD, discovery, booking-return links, dashboard preview,
copy/share and QR generation reuse the same URL helper. Only explicitly loopback
preview origins retain `/sites/<slug>` URLs. Host/forwarded headers cannot choose
an arbitrary destination. Production `/sites/<slug>` redirects to the subdomain;
old query strings are deliberately not forwarded to the public business host.
The root server page dispatches validated business hosts to the existing business
page renderer. This avoids an absolute rewrite to the internal origin when Next
normalizes loopback hostnames behind forwarded HTTPS (caught by real HTTP tests).
The platform landing markup is extracted unchanged for its existing branding tests. A subdomain cannot
render another business via `/sites/other-name`; such requests return 404.
Non-public navigation returns to the configured platform origin. Raw API/webhook,
Next asset and media requests are never reconstructed by these redirects.

The existing trusted-edge assertion is still required in production. Extra ports,
malformed/nested/unrelated hosts and infrastructure labels are rejected. The local
Cloudflare Worker source aligns infrastructure reservations; no Worker, DNS or
Render changes were made. Host-only `__Host-` secure session cookies and existing
CSRF/origin checks are retained; no shared-domain authentication cookie is added.
Existing maintenance, indexing, publication and payment gates remain unchanged.

## Privacy and moderation boundary

New public profile/service/content mutations reject obvious email, phone, street
address, precise coordinate pairs, external URL/domain, social contact instructions and HTML/script markers.
Checks normalize NFKC Unicode and also compare the private operating address.
Publication independently rechecks text. Historical unsafe public text is replaced
in read projections (including discovery/metadata/structured data), not rewritten
in persisted history. Exact addresses are no longer emitted in public website
projections, including historical explicitly-public addresses. Approximate city/ZIP
remains. Private worker identity, email, phone, declaration timestamps and precise
coordinates are not included. Authorized confirmed-booking contact disclosure is
unchanged.

These are conservative deterministic checks, not comprehensive circumvention
prevention. Obfuscated words/numbers, novel contact instructions, logos, image text,
photo QR codes and visual location clues still need moderation. No OCR or image
contact screening is claimed. Upload guidance explicitly prohibits these details
and discloses that photos are not automatically screened. Image decoding and
metadata removal are security measures, not content moderation. Trademark/name
impersonation also requires a reporting/manual review process beyond reserved names.

## Local acceptance

Final command results are recorded below. Physical-device,
real DNS/TLS/Cloudflare routing and deployed ingress behavior require separately
authorized deployment acceptance. No production resource or provider is used here.

## Exact Assignment 7 inventory

- `app/api/core/route.ts`
- `app/api/qr/route.ts`
- `app/find/page.tsx`
- `app/globals.css`
- `app/page.tsx`
- `app/request/[slug]/[offeringId]/page.tsx`
- `app/sites/[slug]/page.tsx`
- `components/PlatformLanding.tsx`
- `components/core/Builder.tsx`
- `components/core/Dashboard.tsx`
- `components/core/ManagementForms.tsx`
- `components/core/RequestForm.tsx`
- `components/core/SiteView.tsx`
- `docs/WEBSITE_BUILDER_CANONICAL_SUBDOMAINS.md`
- `lib/core/business.ts`
- `lib/core/ingress.ts`
- `lib/core/onboarding.ts`
- `lib/core/validation.ts`
- `lib/domain/website.ts`
- `proxy.ts`
- `scripts/onboarding-browser.mjs`
- `scripts/website-routing-http.mjs`
- `scripts/worker-onboarding-postgres.mjs`
- `tests/branding.test.ts`
- `tests/website-builder.test.ts`
- `workers/jobfray-ingress.mjs`


## Final validation evidence

Local commands use scrubbed environments and mock providers. Database acceptance
creates its own PostgreSQL 17 cluster; it never accepts an application database URL.

| Command/check | Result |
| --- | --- |
| `npm run typecheck` (`tsc --noEmit`) | Passed, zero errors |
| `npm run lint` (`eslint . --max-warnings=0`) | Passed, zero errors/warnings |
| Complete Node TS/MJS regression inventory | 396 passed, zero failures/cancellations/skips; existing 386 plus 10 new definitions |
| `npm run schema:validate` | Passed; schema unchanged |
| `node scripts/worker-onboarding-postgres.mjs --website` | 10 passed, all 10 migrations/catalog boundaries accepted; restricted role, nonce/cluster identity verified |
| `npm run build` | Passed; platform/tenant root is dynamic |
| `node scripts/website-routing-http.mjs` | Passed actual loopback HTTP in production mode with synthetic trusted ingress and database/providers disabled |
| `node scripts/phase3-smoke.mjs` | Passed real local HTTP workflows, mock Checkout/webhook/confirmation, QR, upload, privacy and free-quote rejection |
| `node scripts/service-catalog-browser.mjs` | Passed; 20 responsive accessibility scans, zero violations/page errors, PWA route checks |

The full regression inventory explicitly includes `tests/pwa-installation.test.mjs`
in addition to TS tests. The ten new definitions cover name validation, canonical
URL safety, obvious contact rejection, concurrent case-insensitive claims,
publication immutability/unpublish/suspension, unauthorized editing, historical
projection redaction without stored-history changes, all 15,000 constrained theme
combinations, routing/host assertions, mutation rollback and publication revalidation.
Existing contrast coverage is retained. The unchanged landing markup remains under
its original exact branding assertions after extraction; server host dispatch is
verified through actual HTTP separately.

The disposable cluster was stopped and its nonce-owned storage removed. No Prisma
schema, migration, dependency or financial contract changed. Final application,
component, library, test and Worker hashes remained stable through the accepted
build/regression/HTTP run (`artifacts/website-7/source-sha256.json`).


`node scripts/onboarding-browser.mjs` passed the complete three-context guided
flow and actual builder/public website: all 30 color controls, three buttons and
five lettering styles; immediate preview, autosave/resume, synthetic gallery upload,
genuine testimonial, publication review, private contact/location suppression and
subsequent declaration editing. It completed 28 responsive WCAG A/AA scans with
zero violations and captured 14 screenshots. Four scans exercise the actual
published website including gallery/testimonial content. Together with the catalog
browser suite: **48 scans, zero violations** at 320/390/768/1280 pixels. Browser
pages reported no uncaught errors. The expanded browser script separately passed
strict lint; accepted application-source hashes still match.

The original browser selectors were corrected after exact label matching missed
textarea labels; assertions were retained and expanded. Native HTTP tests first
exposed the internal-origin rewrite failure; the final host-dispatch implementation
passed real built-server HTTP acceptance. Final results supersede those failed
intermediate runs.

Final Git: `feat/jobfray-rebuild`, HEAD
`679c9ba604c4101e5ca570185ba758cd935680c3`. All 26 Assignment 7 paths remain
uncommitted/unstaged; the additional pre-existing `scripts/http-smoke.mjs`
line-ending discrepancy remains separately unstaged and normalized-equivalent.
No credentials/environment/generated artifacts are in the inventory. Final free
storage: 16.614 GiB; monitored checks stayed above the 2 GiB threshold.
No production databases/providers, DNS/Cloudflare infrastructure, RF/RFL, remote
Git branches or production Checkout were modified or activated.
