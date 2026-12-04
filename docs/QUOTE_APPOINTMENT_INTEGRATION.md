# Protected quote-to-appointment integration

Scope: the customer journey from the existing response-email link to the responding business's existing published calendar, followed by the existing separately gated Checkout flow. Baseline: `bafd4deb96e52659b6cd159060d203f7d3ed40ee`.

## Behavior and authority

The existing **Accept & Book — $3** action now validates the protected quote and navigates to the canonical business website independently of Checkout availability. The matching service's existing appointment panel opens automatically. Fulfillment is taken from the authorized quote, so the customer does not select it again. The shared `SiteCalendar` renders the same two-row calendar and time buttons, including remaining capacity.

The panel uses the worker's structured quote response, including fixed/estimated pricing, labor/materials designation, and range reasons, through the existing `QuoteTerms` component. The advertised service price is never used as the accepted quote price. Customer name, email, phone, and mobile address remain in the authoritative private quote record and are reused by the existing conversion path; no reentry is required and none of these fields are put in navigation URLs.

With production Checkout disabled, the customer can navigate, view availability, and select a time. Selection only updates browser state. The continuation control remains disabled; it cannot create a hold, request, payment session, or confirmation. Opening and refreshing the calendar do not consume or accept the quote. The existing production `requireCheckout()` and main-host restriction on `quote-convert` remain unchanged.

Once Checkout is separately authorized, the selected slot is revalidated before returning to the main-domain quote page. That page retains the existing financial disclosures, Turnstile, idempotency, and conversion/payment implementation. The service's complete duration, current hours, notice, blocked times, capacity, and geographic admission are enforced by existing calendar/booking functions. A previously active pending booking is continued from the quote rather than silently selecting a replacement or creating another hold.

## Cross-host authorization

- Navigation uses a random 256-bit, five-minute, single-use transfer ticket. Only its hash is stored as the operation ID in the existing `JfOperation` table. The record contains quote ID/version, business ID, exact source/destination origins, and optionally the selected public slot. It contains no customer contact data, address, raw quote capability, or quoted-price payload.
- Tickets travel only in bounded POST bodies, never query parameters or fragments. Expected quote ID/version travel in POST bodies or same-origin request headers, not navigation or calendar query parameters. The only website fragment is the nonsecret `#quote-appointments` UI marker. The existing response-email protected-link format is unchanged.
- Source APIs use existing CSRF, edge identity, and rate limits. The new selection operation is permitted only on the verified matching business origin. Ordinary booking/Checkout host restrictions are unchanged.
- A transient same-origin dispatch response permits forms to its one server-authorized destination with an exact-origin CSP and a nonce-protected submit script. Existing page CSPs are unchanged; no wildcard form/connect allowance is added.
- The quote page's no-referrer policy can make form navigation carry `Origin: null`. Dispatch accepts this only with browser `Sec-Fetch-Site: same-origin`, the existing host-only CSRF cookie/body proof, and a valid source-bound ticket. A null origin from another site is rejected. The transient bridge sends only origin-level referrer information so the cross-host receiver can require the exact authorized source Origin. Customer paths, tokens, and bodies are not referrers.
- The receiver validates expiry, target host, source Origin, unused state, quote version/state, original quote capability, business, and service. It atomically marks the ticket used and sets a separate host-only HttpOnly/Secure/SameSite=Strict quote cookie. No Domain cookie is introduced. Return selection uses another host-only, five-minute cookie; it cannot itself authorize Checkout.
- Expired, declined, revoked, superseded, converted, cross-business, and replayed authorization is rejected. Existing confirmed appointments, financial records, and historical quote descriptions/prices are preserved.

## Persistence and scope audit

No Prisma schema, migration, historical migration, dependency, production configuration, financial gate, email template, notification processor, scheduler, worker dashboard, stylesheet, palette, or typography changed. The new authorization records use the existing generic operations contract; they do not represent bookings or financial jobs. Existing payment workers filter their supported kinds and do not execute these authorization records.

The full changed-file inventory is:

1. `app/api/core/route.ts` — protected context/calendar/selection operations and narrowly scoped source CSRF handling.
2. `app/api/quote-appointment/route.ts` — single-use cross-host receive and host-only cookie exchange.
3. `app/api/quote-appointment/dispatch/route.ts` — CSRF-bound POST bridge with exact destination CSP.
4. `components/core/QuoteAppointmentEntry.tsx` — protected calendar context and POST-only navigation.
5. `components/core/QuotePage.tsx` — navigation independent of Checkout; existing gated final review/conversion.
6. `components/core/ServiceActions.tsx` — automatically open the quoted service's existing panel.
7. `components/core/SiteCalendar.tsx` — quote-bound fulfillment, shared availability, quote terms, and noncommitting time selection.
8. `components/core/SiteView.tsx` — DOM-free shared context wrapper; existing rendering/layout unchanged.
9. `lib/core/http.ts` — host-only selection-cookie name.
10. `lib/core/quotes.ts` — authoritative lifecycle, transfer, slot, and selection validation.
11. `tests/free-quotes.test.ts` — lifecycle, price/contact preservation, fulfillment, origin/CSRF/replay, and Checkout regressions.
12. `next.config.ts` ? apply the unchanged fallback CSP everywhere except the new bridge, which emits its exact-destination nonce policy.
13. `scripts/quote-appointment-browser.mjs` — isolated email-template/browser/accessibility acceptance and mobile screenshots.
14. `docs/QUOTE_APPOINTMENT_INTEGRATION.md` — implementation, security, validation, and scope report.

## Validation and remaining production acceptance

Validation completed:

| Check | Result |
|---|---|
| Application regressions | 598/598 passed |
| Final focused journey/security regressions | 5/5 passed |
| Disposable PostgreSQL quote acceptance | 27/27 passed; owned cluster/storage removed |
| Historical schema/migration and financial guards | Existing checksums, catalog boundaries, rollback/immutability probes passed |
| TypeScript and strict ESLint | Passed |
| Prisma validation | Passed with a nonconnecting local placeholder; schema unchanged |
| Production build | Passed |
| HTTP compatibility and application smoke | Passed |
| PWA regressions | 76/76 passed |
| PWA Chromium browser acceptance | Passed; no physical installation claim |
| Generated email-link journey/browser | Passed; three mobile calendar/quote-term axe scans, zero violations or page/console errors |

New journey fixtures use three generated starts/day; the browser fixture uses eight generated starts/day and shared capacity three. An initial large full-day synthetic PostgreSQL calendar under concurrent test load exceeded the existing 15-second transaction deadline. The scheduling engine and transaction timeout were not changed. A separate Windows file-fixture run encountered an intermittent `EPERM` on its transaction-lock directory; a fresh isolated run passed, and no unrelated persistence correction was made. These observations do not establish a production PostgreSQL defect.

Mobile evidence: `artifacts/quote-journey/browser/quote-calendar-390-0.png` (mobile fixed quote), `quote-calendar-390-1.png` (storefront estimated range), and `quote-calendar-390-2.png` (storefront fixed quote). These use synthetic data only. The final complete diff was reviewed against the integration requirements; the inventory above contains every changed file, and no unrelated change remains.
 The isolated browser test starts from the unchanged Resend template rendered with synthetic transport and maps only its canonical origin to a loopback test server. Production-build route handlers, quote capability/cookies, calendar engine, form bridge, and booking handlers run against fresh synthetic fixtures. The local preview uses path routing intentionally; canonical subdomain and exact-host rejection are separately exercised through production-host API/receiver tests. The disabled-Checkout browser scenario overrides only the sandbox context's Checkout presentation flag; production `quote-convert` rejection is tested independently without enabling gates. Enabled Checkout is tested only with existing sandbox payment infrastructure.

Local tests and synthetic provider transport are not proof of live cross-subdomain behavior. After an authorized manual deployment, verify the existing customer email link, canonical business subdomain, separate host-only cookies, automatic service calendar, locked fulfillment, quoted terms, and noncommitting selection with production Checkout still disabled. Use an explicitly authorized test business and recipient; do not modify Bob's Burgers. Do not enable production Checkout or send duplicate notifications for acceptance.

No production SQL, account deletion, real email, payment, session termination, infrastructure change, or RF/RFL operation was performed.
