# Quote-subdomain Turnstile correction

Approved scope: the four-file quote-hostname patch, focused security regression coverage, complete regression/build validation, and secure inventory/configuration instructions. No customer wording, UI, styling, layout, scheduling, payment gate, schema, migration, or unrelated functionality changes are included.

## Cause and correction

The API already accepted a quote from a trusted, matching, published worker hostname through `tenantQuoteOrigin()`. Its validated hostname was discarded before Turnstile verification, which still expected `jobfray.com`.

The correction carries the server-validated hostname through `QuoteService.submit()` and `AbuseProtection.challenge()` to `TurnstileVerifier.verify()`. The verifier retains exact equality against the expected hostname. Without a quote-host override, it continues to expect `jobfray.com`. No hostname is accepted from customer JSON.

Trusted ingress, published-business matching, CSRF origin/token checks, quote release gates, capabilities, action validation, five-minute token age, future-timestamp rejection, replay protection, rate limits, idempotency, geography, and tenant checks remain enforced. Booking and Checkout call sites, host restrictions, and release gates are unchanged. Quotes remain free and cannot create payments or appointments.

## Cloudflare production configuration

The production widget configuration is not available through the authorized tools/credentials in this session. Its current hostname list was not inspected or changed. Code and local tests cannot prove Cloudflare production configuration or live-token success.

**If the widget lists `jobfray.com`, its subdomains are already covered.** An entry for only `www.jobfray.com` does not cover sibling worker hosts. Wildcard entries are not supported. [Cloudflare hostname management](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/).

Owner configuration check/instructions ([Cloudflare widget settings](https://developers.cloudflare.com/turnstile/get-started/widget-management/dashboard/)):

1. In the authorized Cloudflare account, open **Turnstile**, select the existing production widget whose site key matches Render's `TURNSTILE_SITE_KEY`, and open **Settings > Hostname Management**. Inspect only; do not rotate keys.
2. If `jobfray.com` is present, leave the hostname configuration unchanged. The server patch is still needed because Cloudflare returns the hostname where the proof was issued.
3. If it is absent, the required hostname entry for the platform's root and worker subdomains is `jobfray.com`. Use **Add Hostnames**, enter that bare hostname, and select **Add**, then save if the dashboard requests it. Do not enter a scheme, path, port, or `*.jobfray.com`. Keep existing approved entries. This is a conditional owner instruction, not a configuration change executed by this patch.
4. Preserve the existing widget mode and keys. Do not enable Any Hostname or disable server-side hostname/action verification.
5. After deploying the exact patch commit, test a fresh quote from a published business's own subdomain and the supported main-domain flow. Confirm a persisted submission and worker notification through authorized diagnostics. Reused/expired proofs and unauthorized hostnames must fail; booking/Checkout restrictions must remain in force. Local mocked-provider results below do not substitute for this live acceptance.

## Changed-file inventory

- `app/api/core/route.ts`: retain the validated quote origin and pass only its URL hostname into quote submission.
- `lib/core/quotes.ts`: carry the optional server-controlled expected hostname into challenge validation.
- `lib/core/abuse.ts`: carry that value to the verifier without changing limits/replay state.
- `lib/integrations/turnstile.ts`: optional expected hostname, defaulting to the existing main hostname; unchanged exact comparison and other checks.
- `tests/quote-subdomain.test.ts`: worker/main quote persistence; no payment or booking; unauthorized/unpublished/mismatched tenants; CSRF; hostname/action/age/provider failure/replay protection; main-host booking validation.
- `docs/operations/PRODUCTION_INVENTORY_WINDOWS_RENDER.md`: precise secure, read-only inventory and administrator-allowlist instructions. No credentials or actual connection strings are included.
- `docs/QUOTE_SUBDOMAIN_TURNSTILE.md`: this implementation/configuration/validation report.

## Account inventory

No production account was queried or deleted. Production database access and the running administrator allowlist remain unavailable. The existing read-only inventory SQL and cleanup runbook remain unchanged. The separate Windows/Render instructions explain obtaining the exact data privately, identifying Bob's Burgers by confirmed IDs, preserving administrators/operational identities/protected history, and stopping before deletion. A verified fresh backup/restore and exact final owner approval remain required before any destructive action.

## Validation and release

Completed validation: production build; TypeScript; strict ESLint; Prisma validation; four focused real-route/security tests; disposable PostgreSQL quotes (20/20) and abuse (18/18); isolated HTTP/application acceptance; PWA unit (38/38) and Chromium acceptance; responsive website/panel browser checks at 320/390/768 widths with five axe scans and no violations or page errors. The complete final application regression suite passed **585/585 tests**. The Windows PowerShell blocks passed parsing, and a synthetic DPAPI encryption/decryption round-trip passed under the normal Windows user context. No production inventory or credentials were used. All mutable acceptance fixtures are isolated and synthetic. No live customer quote, payment, booking, provider configuration change, account deletion, migration, or financial activation is authorized by this change. RF and RFL are untouched. Render deployment access remains unavailable; the exact main-branch commit is supplied for manual deployment.

Scope audit: all four application files match the exact previously approved proposal after line-ending normalization. The only additions are the focused security test and the two requested implementation/inventory instruction documents. No other application files, schema, migrations, financial gates, or UI assets are changed. The original PostgreSQL abuse run had one transient loopback-connection failure; its isolated rerun passed. Initial route-test fixture reuse was corrected to respect existing photo ownership and outstanding-quote protections; application guards were retained.

Final audit result: seven files reviewed; four application files exactly match the approved patch; one security regression file and two requested instruction/report files are the only additions. `git diff --check` passed. No schema/dependency change, production configuration change, account deletion, RF/RFL modification, or unrelated UI/wording change was made. All required local checks passed after correcting synthetic fixtures and rerunning the transient PostgreSQL connection failure. Live Cloudflare configuration/token acceptance and Render deployment remain unverified because authorized access is unavailable.
