# Assignment 13 - Marketing and public experience

## Checkpoint

Assignment 12 checkpoint: `d57e90f2bb1498c4ec73db08cbe1b3bd38a99952` (`feat: finalize worker dashboard and verified reviews`). All 40 paths matched the accepted final SHA-256 inventory. The prior 443 regression, 14 native PostgreSQL, 38 PWA and 36 browser scan results were reviewed. Historical migration checksums/catalog snapshots, Prisma schema, financial contracts and HTTP smoke CRLF were preserved. The working tree was clean after the checkpoint. No push or deployment occurred.

## Public navigation and copy placement

| Route / surface | Result |
| --- | --- |
| `/` | Existing two-card layout, customer first: Find Local Workers -> `/find`; Get Your Free Website -> `/for-businesses`. Approved core message: Free for workers. Free to search. Just $3 to book. Existing headline, palette, logo, footer and Install App boundary retained. |
| `/for-businesses` | Approved worker heading, paragraphs, all seven benefits, promise and closing are verbatim. Create Your Free Website -> unified `/register?entry=start`. Existing three advisory registration contexts and $0 pricing panels remain. |
| `/find` | Approved customer heading. Search remains above optional How JobFray works content containing all approved customer paragraphs, six benefits and closing verbatim. Existing filters, privacy, results, pagination, geo validation and genuine review summaries remain. |
| `/booking-fee` | Approved fee heading and all three paragraphs verbatim. Separate current fee/tax, independent service-payment, cancellation/refund and private-preview disclosures. No required intermediate booking screen. |
| Discovery / fee disclosures | One-click About the $3 booking fee link beside search, plus explanation link inside existing fee disclosures. |
| Direct appointment review / quote booking | Optional explanation opens a separate tab with explicit accessible notice, preserving entered booking data. Snapshot amount still comes from the server. |
| Worker websites | Existing canonical attribution/acquisition link, sharing, QR, local discovery return link, self-reported qualifications and genuine verified-review display retained. Service-oriented display wording replaces generic offering language. |

Approved copy lives in `lib/public-copy.ts`, separate from immutable financial disclosure contracts. Tests assert the complete approved wording. Public components reuse the existing server-rendered architecture, Link and visual components. No new dependencies, fonts, animations, image generation or customer authentication flows.

Worker acquisition explains included personalized `businessname.jobfray.com` addresses, no registration/renewal expenses, no payment information, no paid tiers, independent service payments and free quote requests. All eight requested provider examples are present. The 15-minute setup target is expressly an estimate, and no customer/revenue/growth guarantee is made.

## Terminology and transparency review

- Removed obsolete rental/reservation advertising from root metadata.
- Corrected current Terms' booking/reservation wording to appointment facilitation; retained the prominent draft/not legally reviewed status, recorded disclosure text and historical compatibility explanations.
- Removed unnecessary Stripe-connection jargon from current payment marketing. No financial integration changed.
- Current pricing copy distinguishes free worker websites and quotes from the separate $3 customer appointment booking fee.
- Public website headings and contact/payment explanations use service, worker and confirmed booking terminology.
- Historical Rental/Reservation/paid-quote branches, fee policy readers, snapshots, immutable disclosures, enums, migrations and legitimate historical documentation remain unchanged. They are not new-service choices or current marketing claims. A literal source search can still find these intentionally retained compatibility branches.
- Licensing/insurance are explicitly self-reported, not independently verified. Verified reviews require eligible paid completed appointments and are separate from worker-provided testimonials. No workmanship or insurance guarantee. Quote response is not guaranteed; confirmed appointments require verified fee payment.
- Customer cancellation is nonrefundable by default subject to law; worker cancellation/administratively verified no-show qualifies for the recorded fee refund, pending provider confirmation. No new legal/tax determination; booking-fee tax treatment remains under review.

## Metadata and discoverability

Root and public-page titles/descriptions now describe independent local services and free worker websites. The shared metadata helper supplies accurate Open Graph/Twitter descriptions and the existing approved 512px JobFray icon, with configured-origin canonical URLs. No customer or private business fields are introduced into metadata. Existing worker website structured data remains limited to sanitized public name, description, canonical URL and approximate city; no invented ratings, credential verification or precise coordinates.

Root noindex, conditional public-indexing gates, robots rules, canonical subdomain routing and publication/maintenance/Checkout gates are unchanged. There was no sitemap implementation to update; no sitemap or indexing activation was introduced. Production metadata remains dependent on the existing configured canonical origin.

## Validation and limitations

| Command | Final result |
| --- | --- |
| `npm run typecheck` | Passed, zero errors |
| `npm run lint` | Passed, zero errors/warnings |
| `npm test` | 450 passed; zero failures, cancellations or skips (443 existing plus 7 new) |
| `npm run schema:validate` with dummy loopback URL | Passed; no database connection |
| `npm run build` | Passed, including `/booking-fee` |
| `node scripts/http-smoke.mjs` | Passed, including legacy redirects, disclosure preservation, trusted-ingress/spoofing rejection and noindex/robots |
| `node scripts/phase3-smoke.mjs` | Passed: synthetic HTTP auth/onboarding/catalog/publication/privacy/QR/media/mocked payment and quote compatibility |
| `node scripts/public-experience-browser.mjs` | Passed: 16 scans, zero violations/page errors; 8 screenshots; both entry paths, free unified registration, privacy/attribution, genuine review absence, booking review fee and non-destructive new-tab explanation |
| `DISCOVERY_ARTIFACT_DIR=artifacts/public-13/discovery node scripts/discovery-browser.mjs` (PowerShell process environment) | Passed: 20 scans, zero violations/page errors; search, all three prices, filters, canonical links, geography, denied/granted geolocation and actual keyboard navigation |
| `node --test tests/pwa-installation.test.mjs` | 38 passed; zero failures/skips |
| `PWA_ARTIFACT_DIR=artifacts/public-13/pwa node scripts/pwa-browser.mjs` (PowerShell process environment) | Passed: real local Chromium eligibility, allowlist/standalone hiding, iOS/unsupported simulations, offline safety; no manifest/installability/console/responsive errors |
| `git diff --check` | Passed |

The eight actual local screenshots are in `artifacts/public-13/browser/`: `landing-390.png`, `landing-1280.png`, `worker-acquisition-390.png`, `worker-acquisition-1280.png`, `customer-discovery-390.png`, `customer-discovery-1280.png`, `booking-fee-390.png`, `booking-fee-1280.png`. All pages were scanned at 320, 390, 768 and 1280 pixels. Automated scans and keyboard checks supplement visual inspection; complete manual WCAG conformance is not claimed.

Final source hashes: `artifacts/public-13/final-source-sha256.json`. Detailed evidence: `artifacts/public-13/browser/results.json`, `discovery/results.json`, `pwa/browser.json` and `artifacts/public13-*.log`. Browser fixtures use synthetic local file storage, mocked providers and blocked external networking. The screenshot fixture owns a nonce-marked temporary sandbox and removes it after completion. It creates no Checkout or payment; the separate HTTP compatibility suite simulates payments locally. No production database, provider or infrastructure is used. No fresh PostgreSQL acceptance was needed for this presentation-only batch; schemas, migrations, repositories and stored disclosure contracts are unchanged.

Physical-device installation/notification delivery and deployed behavior are not claimed. Legal, tax, moderation and retention review remain separate release prerequisites. Maintenance, customer Checkout and indexing remain restricted. No schema, migration, environment, dependency, authentication/authorization policy, financial calculation or historical disclosure change.

## Exact changed-file inventory

- `app/booking-fee/page.tsx`
- `app/find/page.tsx`
- `app/for-businesses/page.tsx`
- `app/globals.css`
- `app/layout.tsx`
- `app/page.tsx`
- `app/terms/page.tsx`
- `components/BookingFeeHelp.tsx`
- `components/BusinessExperience.tsx`
- `components/MarketplaceCopy.tsx`
- `components/PaymentDisclosures.tsx`
- `components/PlatformLanding.tsx`
- `components/core/QuotePage.tsx`
- `components/core/RequestForm.tsx`
- `components/core/SiteView.tsx`
- `docs/MARKETING_PUBLIC_EXPERIENCE.md`
- `lib/public-copy.ts`
- `lib/site.ts`
- `scripts/discovery-browser.mjs`
- `scripts/public-experience-browser.mjs`
- `tests/branding.test.ts`
- `tests/public-experience.test.ts`
