# Public experience overhaul and registration repair

## Verified diagnosis

At the previous live commit 9c9c368161396b03059cff0cc14761c380b70b13, actual browser registration for the owner-approved synthetic recipient returned HTTP 200 and persisted one account. The verification email arrived from notifications@mail.jobfray.com. Its real request capability verified successfully, and login reached guided onboarding. Logout succeeded. No existing account was overwritten or repurposed.

The reproduced defect was the absence of a clear next screen after registration: the completed form remained visible with a small generic status message. Session-bootstrap failures were swallowed, and upstream non-JSON errors were not translated into actionable messages. No evidence established an account-persistence or email-delivery failure in this reproduction.

The navigation logo was a real broken image: the internal Next image-optimizer URL returned HTTP 403 while the approved raw PNG was available. Trusted ingress remains enforced. The fixed, local header logo now uses unoptimized delivery. Existing JF artwork is preserved; favicon and Apple touch versions are format/size conversions, not a replacement identity.

## Implementation

- Explicit Check your email, verified, and password-updated next steps; visible session connection failures and retry; required-field errors; labeled password help; secure POST fallback disabled until bootstrap; no credentials in URLs.
- Single in-flight session bootstrap; validated response shape; safe network/non-JSON messages; no automatic mutation retries. Password rules, verification, CSRF, session policy, and tenant authorization are unchanged.
- Central soft-white #FAF9F6, celadon #ACE1AF, and charcoal #36454F palette; charcoal-on-celadon buttons; modern public typography/cards/forms; responsive approved stacked headlines and two entry cards.
- Worker pricing immediately below headline, concise benefits, example subdomain, and one Get Started action. Historical entry-context routes remain supported.
- Search-first discovery with concise icon-led customer information and accessible geographic/payment/refund details.
- Header asset repair, real 32px favicon, 180px Apple touch icon, and matching manifest/theme colors. Existing PWA allowlist and worker-selected website theme contracts remain unchanged.

## Validation of final working tree

- TypeScript: PASS, zero errors. Strict ESLint: PASS, zero warnings.
- Complete application regressions: 496 passed, zero failed/cancelled/skipped.
- PWA regressions: 38 passed. Prisma validation: PASS.
- Production webpack build: PASS (Next 16.4.6, local synthetic/offline-provider configuration).
- Current HTTP suite and its authoritative legacy compatibility assertions: PASS, unchanged assertion source/newline convention.
- Installed Chromium browser: 20 WCAG A/AA scans at 320, 390, 768, and 1280px; zero violations, overflow, or page errors. Actual search, synthetic published service, private metadata, booking review, no-charge fee explanation, registration failure/success UI, and CSP nonce checks passed.
- PWA Chromium eligibility, manifest, worker, user-action-only dialog, dismissal, simulated iOS, and simulated standalone behavior: PASS. No physical installation claimed.
- First sandboxed TS regression attempt failed before test execution because uv_os_get_passwd returned ENOMEM. The authorized rerun outside that Windows sandbox, with external networking blocked, passed all 496 tests.
- The first HTTP pass identified an omitted explicit quote-only-payment prohibition in shortened copy. That sentence was restored; the unchanged suite and final browser/build checks passed.
- Git diff validation: PASS. No dependencies, schemas, migrations, financial calculations, provider integration, or HTTP-smoke bytes changed.

## Production release controls

Read-only preflight verified the exact prior deployment, Starter one instance, disabled Auto-Deploy, production and retained recovery boundary fifteen with approved checksums/catalog/ACL, available PITR, public routing, free quotes enabled, Checkout/indexing/temporary acceptance disabled, and existing financial scheduler. A private deployment record tracks the normal connection drain, exact candidate, deployment, runtime checks, and reconciliation restoration. No database migration is part of this release.

## Evidence and limitations

Local screenshots: artifacts/public-overhaul/browser (landing, worker acquisition, discovery, registration, and fee information at 390/1280). Actual deployed onboarding and public screenshots are captured after deployment in the same ignored artifact area. Private diagnostic records and the test account password remain in restricted DPAPI-encrypted storage, outside Git. No financial transaction is created. Checkout remains disabled pending the separately unresolved tax classification. Physical device acceptance and owner evaluation of the existing builder remain manual. The original owner-specific flash could not be attributed to an unobserved backend failure; the verified defects and tested boundaries are stated above.

## Exact committed inventory

- `app/find/page.tsx`
- `app/for-businesses/page.tsx`
- `app/globals.css`
- `app/layout.tsx`
- `app/manifest.webmanifest`
- `app/favicon.ico`
- `components/MarketplaceCopy.tsx`
- `components/PaymentDisclosures.tsx`
- `components/PlatformLanding.tsx`
- `components/SiteShell.tsx`
- `components/core/AuthForm.tsx`
- `components/core/api.ts`
- `lib/public-copy.ts`
- `public/apple-touch-icon.png`
- `scripts/public-experience-browser.mjs`
- `tests/auth-client-response.test.ts`
- `tests/branding.test.ts`
- `tests/public-experience.test.ts`
- `docs/PUBLIC_EXPERIENCE_REGISTRATION_REPAIR.md`
