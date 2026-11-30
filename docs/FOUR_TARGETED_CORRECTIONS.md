# Four targeted corrections

## Status

| Correction | Result |
| --- | --- |
| 1. Conditional fulfillment | Complete. Appointment panels already behaved correctly, so their implementation was left unchanged. Quote and downstream booking forms now omit the fulfillment question for a single method. Single-method booking forms fetch authoritative availability immediately. Combined services retain their selector and conditional address field. |
| 2. Logo reliability | Local corrections and verification complete; the specific production failure remains unconfirmed without Render access. The original photo is rejected as unclear, not classified as confidently detected contact information. Native worker exit is now awaited, cleanup errors cannot leave the lock permanently set, and protected diagnostics distinguish failure mechanisms. |
| 3. Relevant errors | Complete within the audited error paths. Authentication, common required fields, password requirements, address/provider errors, capacity errors, response parsing, network errors, and upload errors now have relevant wording. Internal diagnostics remain server-side. No account-existence disclosure was added. |
| 4. Website addresses | Existing permanent enforcement verified and unchanged. Addresses remain editable before first publication and locked after publication and unpublishing. Only the requested label/full read-only address presentation and its form serialization changed. |

## Logo-screening findings

The old “temporarily unavailable” message represented several distinct conditions: RSS above the 320 MiB admission threshold, a sampled RSS ceiling of 480 MiB, and engine failure. Timeouts and concurrent requests had separate wording. Without production diagnostics, the owner's second failure cannot be attributed to one of those branches.

Two concrete lifecycle issues were found:

1. The installed Tesseract 7 implementation calls the native worker's `terminate()` without awaiting its promise. Awaiting the Tesseract wrapper alone therefore did not establish that the native thread had exited. Rapid retries could encounter memory from the preceding worker. Screening now waits for native thread exit before releasing its concurrency lock.
2. An exception from cleanup could bypass `busy = false`. Cleanup now releases the lock in `finally`, rejects the operation accurately, and records a sanitized cleanup diagnostic. A native-thread regression verifies actual exit before completion; failure injection verifies initialization rejection, cleanup failure, concurrency, timeout, and memory-admission recovery.

These are verified local findings, not proof that either caused the observed Render failure. Existing time and memory ceilings remain unchanged. A still-pending initialization remains bounded by the existing timeout and blocks overlapping OCR until it settles; no unsafe retry bypass or additional infrastructure was introduced.

The owner-authorized original was read only for local, in-memory tests. It was not copied into the repository, uploaded, committed, or attached to a business. Three original-photo attempts each returned **“Please upload a clearer image.”** Each immediately following legitimate logo succeeded. In the final sampled sequence, original scans took 5,915–7,416 ms; legitimate retries took 1,925–2,994 ms; process RSS peaked at 285 MiB. After native cleanup, per-attempt RSS was 115–136 MiB, compared with 226–272 MiB after earlier wrapper-only scans in the baseline sequence. These are local Windows measurements under local test load, not Render measurements or a guarantee of production headroom.

All 16 existing synthetic screening fixtures passed: 14 prohibited examples were rejected, and two legitimate text logos were accepted. They cover printed contact information, stylized/freehand digits, rotation, transparency, and QR codes. The highest sampled RSS was 220 MiB; the slowest fixture took 12,096 ms while other validation was running. General handwriting recognition remains limited; the original photograph's contact text is still not confidently recognized.

Protected `logo_screening_failure` events record only reason, phase, elapsed time, and RSS. Reasons include memory admission, concurrency, memory ceiling, engine, timeout, cleanup, clarity, and contact detection. Images, recognized text, contact information, and provider bodies are not logged.

| Condition | User-visible message |
| --- | --- |
| Confident contact detection | Your logo contains prohibited contact information. |
| Insufficient clarity | Please upload a clearer image. |
| Unsupported type | Please upload a JPEG, PNG, or WebP image. |
| Excessive size | Your logo must be 5 MB or smaller. |
| Screening operation failure | Unable to check your logo. Please try again. |

## Error-message audit

Reviewed the shared API response boundary, authentication form, client mutation/query/upload handling, the downstream availability fetch, common input contracts, quote contact validation, and provider/location failure classification. Shared handling covers the existing forms without changing their design.

- Incorrect credentials use the same “Incorrect email or password.” response for unknown and known accounts. Scrypt work, legacy upgrades, limits, and account/session checks remain in place.
- Verification status is disclosed only after the password has been validated. Registration and recovery enumeration protections remain unchanged.
- A failed login no longer broadcasts the UI event for an expired authenticated session. Other unauthorized requests retain that event.
- Sign-in errors appear inside the sign-in form. Recoverable errors retain entered email and other form data.
- Missing fields identify common business, service, contact, location, and password fields. Password errors identify unmet requirements without changing the policy.
- Network failures use “Unable to connect. Please try again.” Ordinary validation errors retain their relevant messages instead of becoming connection errors.
- Address-not-found, outside-area, and provider-check failures remain distinct and reveal no coordinates or private geography. Appointment-capacity conflicts use the requested unavailable-appointment message.
- Malformed upstream responses, internal exception text, database/provider terminology, HTML, and URLs are sanitized at shared boundaries. Protected server logs retain safe correlation, error classification, and controlled diagnostic codes, without raw provider bodies or credentials.
- Existing financial and release decisions are unchanged; only their relevant public error presentation is affected.

## Website-address verification

Inspected the business model, Prisma persistence, `saveProfile`, `publish`, `unpublish`, canonical URL helpers, and existing tests. `published` is a persistent first-publication sentinel: unpublishing changes status without clearing it. `saveProfile` checks that sentinel before accepting a changed slug. No server enforcement, routing, collision, QR, or persistence implementation was rewritten.

New acceptance covers renaming a draft, rejecting a rename after publication, rejecting a rename after unpublishing, and independently editing business name and slogan. Browser acceptance verifies the editable draft field and the complete read-only `https://…jobfray.com` value after publication and unpublishing. The existing input styling, position, surrounding form, and dashboard design remain unchanged.

No schema change or migration is required. No production database operation was executed.

## Validation

Final results and the exact inventory are recorded below. All application/browser fixtures were isolated synthetic data. Disposable PostgreSQL used a fresh local cluster and preserved historical financial hashes. Bob's Burgers was not opened or modified. RF and RFL were not accessed or changed.

## Scope audit

Every changed application hunk belongs to conditional fulfillment, logo/error reliability, relevant error handling, or website-address presentation. Existing appointment-panel fulfillment and server website-address immutability were deliberately left unchanged. No CSS, palette, typography, marketing copy, dashboard layout, dependency, database migration, financial decision, retention gate, release setting, or Auto-Deploy setting was changed. Test edits update exact error-wording assertions and add the requested acceptance cases. New scripts and this report provide requested diagnostics and evidence.

The complete changed-file inventory and Git diff were inspected. All 24 files map to the four corrections or their requested validation/reporting. No unauthorized modification was identified, and the whitespace/error check passed. No unrelated application defect was corrected. The unresolved production screening cause and general handwriting limitation are reported rather than claimed resolved.

## Deployment and remaining limitations

No authorized Render connection is available. Production logs, Linux resource use, and the exact cause of the second production upload failure could not be inspected. No production deployment or configuration change was performed. The final reply supplies the pushed main commit for manual deployment.

Local results do not establish comprehensive handwriting screening or physical-device behavior. Existing stored logos were not automatically rescanned or modified. A permanently stalled OCR initialization still requires operational investigation; the safety lock is not bypassed to start overlapping workers.

## Exact changed-file inventory

| File | Authorized scope |
| --- | --- |
| `components/core/AuthForm.tsx` | 3: field-specific validation and errors inside the sign-in form |
| `components/core/ManagementForms.tsx` | 4: website-address label, full read-only value, and preserved slug serialization |
| `components/core/QuoteRequestForm.tsx` | 1: omit single-method fulfillment question |
| `components/core/RequestForm.tsx` | 1, 3: conditional selector, immediate single-method availability, and safe query errors |
| `components/core/api.ts` | 2, 3: exact upload messages and shared sanitized response/network handling |
| `docs/FOUR_TARGETED_CORRECTIONS.md` | Requested report, exact inventory, validation, scope audit, and limitations |
| `lib/core/http.ts` | 3: safe public errors and protected diagnostic classification |
| `lib/core/logo-screening.ts` | 2: exact messages, native-thread cleanup, lock release, and safe diagnostics |
| `lib/core/media.ts` | 2, 3: accurate type, size, decoding, and busy errors without relaxing upload checks |
| `lib/core/public-errors.ts` | 3: public error wording and sanitization only |
| `lib/core/quotes.ts` | 3: relevant missing contact/work/address errors |
| `lib/core/security.ts` | 3: exact authentication and login-throttle wording |
| `lib/core/validation.ts` | 3: specific fields, email, phone, ZIP, and time-zone error handling |
| `lib/domain/onboarding.ts` | 3: identify missing fields in existing setup validation |
| `lib/domain/password.ts` | 3: identify unmet existing password requirements |
| `scripts/final-refinement-browser.mjs` | 2: update the existing exact contact-rejection assertion |
| `scripts/four-corrections-browser.mjs` | 1-4: isolated browser, accessibility, and screenshot acceptance |
| `scripts/logo-retry-regression.ts` | 2: authorized local retry and memory diagnostics; no image copying |
| `tests/auth-client-response.test.ts` | 3: update the exact network-error wording expectation |
| `tests/core.test.ts` | 3: update case-sensitive login/verification wording expectations |
| `tests/four-corrections.test.ts` | 2, 3: exact upload/public errors, enumeration protection, and attempt limits |
| `tests/location-security.test.ts` | 3: update incorrect-password wording expectation |
| `tests/logo-lifecycle.test.ts` | 2: initialization, cleanup, concurrency, timeout, memory, and native-exit regressions |
| `tests/website-builder.test.ts` | 2, 4: exact rejection wording and unchanged permanent address-lock acceptance |

## Validation results

| Check | Result |
| --- | --- |
| TypeScript | Passed. |
| Strict ESLint | Passed with zero warnings. |
| Prisma | Existing schema valid; validation-only loopback URL. |
| Production build | Passed, Next.js 16.4.6 with webpack. |
| Full application regressions | 572/572 passed. |
| Final focused errors/logo lifecycle | 12/12 passed. |
| Disposable PostgreSQL website acceptance | 13/13 passed; historical migration/catalog and financial hashes preserved. |
| HTTP compatibility | Passed public routes, host/tenant restrictions, fees, indexing, headers, and fail-closed routes. |
| Application HTTP workflow | Passed synthetic registration, verification, login, CSRF rejection, setup, publication, geography, QR, uploads, mock payment/confirmation, and idempotency. |
| PWA | 38/38 unit tests and isolated browser install/offline/private-cache regressions passed. |
| Focused browser | All three fulfillment contracts in preview and published panels; downstream single-method forms; conditional addresses; immediate availability; rejected logo then valid logo; draft address edit; permanent read-only URL; and incorrect password with retained email passed. |
| Accessibility | Seven focused WCAG 2 A/AA and 2.1 AA scans had zero violations. Automated checks are not exhaustive accessibility certification. |
| Screening | 16/16 synthetic cases; three original-photo clarity rejections, each followed by a successful legitimate scan; five injected/native lifecycle tests passed. |

Initial test failures were limited to old wording expectations and an incorrect mock-restoration call in the newly added test. Assertions and the test API usage were corrected. No unrelated application behavior was changed to make tests pass.

All evidence is local under `artifacts/four/`. Ignored screenshots, private local-path command logs, disposable fixture data, and the owner's photograph are not committed.

## Mobile evidence

- [Mobile-only appointment panel](../artifacts/four/browser/published-Mobile-Service.png)
- [Storefront-only appointment panel](../artifacts/four/browser/published-Storefront-Service.png)
- [Combined appointment panel](../artifacts/four/browser/published-Combined-Service.png)
- [Mobile-only quote and service address](../artifacts/four/browser/published-quote-Mobile-Service.png)
- [Storefront-only quote](../artifacts/four/browser/published-quote-Storefront-Service.png)
- [Combined quote](../artifacts/four/browser/published-quote-Combined-Service.png)
- [Preview mobile-only quote](../artifacts/four/browser/preview-quote-Mobile-Service.png)
- [Dashboard website-address field](../artifacts/four/browser/dashboard-website-address.png)
- [Incorrect-password error](../artifacts/four/browser/incorrect-password.png)
