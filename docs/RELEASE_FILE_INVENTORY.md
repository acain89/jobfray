# Proposed cumulative post-deployment release inventory

Base deployed release: `28b8f6a8125944ddab2f7717d6c625f7754291d3`.

This inventory includes all prior 26 refinements and Assignment 27 mandatory directory participation. The earlier 163-entry pre-launch release was incorporated into the deployed base. Entries require explicit owner review. Nothing has been staged, committed, pushed or deployed.

95 release entries:

| Git state | Path |
|---|---|
| `M` | `README.md` |
| `??` | `app/account/page.tsx` |
| `M` | `app/api/core/route.ts` |
| `M` | `app/globals.css` |
| `M` | `app/terms/page.tsx` |
| `??` | `app/terms/versions/2026-12-28/page.tsx` |
| `M` | `components/SiteShell.tsx` |
| `??` | `components/core/AccountAccess.tsx` |
| `M` | `components/core/AuthForm.tsx` |
| `M` | `components/core/Confirmation.tsx` |
| `??` | `components/core/CopyButton.tsx` |
| `M` | `components/core/CustomerSafety.tsx` |
| `M` | `components/core/Dashboard.tsx` |
| `M` | `components/core/EmailVerification.tsx` |
| `M` | `components/core/GeneratedSchedule.tsx` |
| `M` | `components/core/ManagementForms.tsx` |
| `M` | `components/core/NoShowReview.tsx` |
| `M` | `components/core/Onboarding.tsx` |
| `M` | `components/core/OperationalConsole.tsx` |
| `??` | `components/core/PasswordInput.tsx` |
| `??` | `components/core/PhoneInput.tsx` |
| `M` | `components/core/PublicGeography.tsx` |
| `M` | `components/core/QuoteDashboard.tsx` |
| `M` | `components/core/QuotePage.tsx` |
| `M` | `components/core/QuoteRequestForm.tsx` |
| `M` | `components/core/RequestForm.tsx` |
| `M` | `components/core/ReviewModeration.tsx` |
| `M` | `components/core/SaveState.tsx` |
| `M` | `components/core/ScheduleInputs.tsx` |
| `M` | `components/core/SelectedAppointment.tsx` |
| `M` | `components/core/SiteCalendar.tsx` |
| `M` | `components/core/SiteView.tsx` |
| `??` | `components/core/WebsiteAddress.tsx` |
| `M` | `components/core/WorkerDetails.tsx` |
| `M` | `components/core/api.ts` |
| `M` | `docs/DASHBOARD_PUBLIC_DISCOVERY.md` |
| `??` | `docs/DIRECTORY_PARTICIPATION.md` |
| `??` | `docs/POST_DEPLOYMENT_REFINEMENTS.md` |
| `M` | `docs/RELEASE_FILE_INVENTORY.md` |
| `??` | `lib/core/availability-message.ts` |
| `M` | `lib/core/business.ts` |
| `M` | `lib/core/configuration.ts` |
| `M` | `lib/core/discovery-availability.ts` |
| `M` | `lib/core/discovery-contract.ts` |
| `M` | `lib/core/discovery.ts` |
| `M` | `lib/core/geography-management.ts` |
| `??` | `lib/core/geography-rollout.ts` |
| `M` | `lib/core/http.ts` |
| `M` | `lib/core/onboarding-location.ts` |
| `M` | `lib/core/onboarding.ts` |
| `M` | `lib/core/providers.ts` |
| `M` | `lib/core/public-geography.ts` |
| `M` | `lib/core/security.ts` |
| `M` | `lib/core/site-calendar.ts` |
| `M` | `lib/core/validation.ts` |
| `M` | `lib/domain/onboarding.ts` |
| `??` | `lib/domain/presentation.ts` |
| `M` | `lib/domain/readable.ts` |
| `M` | `lib/domain/schedule-preview.ts` |
| `M` | `lib/integrations/notifications.ts` |
| `M` | `lib/policies/booking-consent.ts` |
| `M` | `scripts/customer-lifecycle-browser.mjs` |
| `M` | `scripts/dashboard-public-browser.mjs` |
| `M` | `scripts/dec21-refinements-browser.mjs` |
| `M` | `scripts/eight-corrections-browser.mjs` |
| `M` | `scripts/final-production-dec20-browser.mjs` |
| `M` | `scripts/onboarding-browser.mjs` |
| `M` | `scripts/phase3-smoke.mjs` |
| `M` | `scripts/policy-consent-browser.mjs` |
| `??` | `scripts/post-deployment-management-browser.mjs` |
| `??` | `scripts/post-deployment-refinements-browser.mjs` |
| `M` | `scripts/premium-dec20-browser.mjs` |
| `M` | `scripts/worker-onboarding-postgres.mjs` |
| `M` | `tests/appointments.test.ts` |
| `M` | `tests/core.test.ts` |
| `M` | `tests/customer-journey.test.ts` |
| `M` | `tests/customer-lifecycle.test.ts` |
| `M` | `tests/dec21-refinements.test.ts` |
| `M` | `tests/discovery.test.ts` |
| `M` | `tests/email-verification-flow.test.ts` |
| `M` | `tests/final-production-dec20.test.ts` |
| `M` | `tests/free-quotes.test.ts` |
| `M` | `tests/geocodio.test.ts` |
| `M` | `tests/launch-interface.test.ts` |
| `M` | `tests/location-security.test.ts` |
| `??` | `tests/mandatory-directory.test.ts` |
| `M` | `tests/onboarding.test.ts` |
| `M` | `tests/policy-consent.test.ts` |
| `??` | `tests/post-deployment-refinements.test.ts` |
| `M` | `tests/premium-dec20.test.ts` |
| `M` | `tests/public-discovery-postgres.test.ts` |
| `M` | `tests/public-discovery.test.ts` |
| `M` | `tests/public-experience.test.ts` |
| `M` | `tests/service-catalog.test.ts` |
| `M` | `tests/stabilization.test.ts` |

Excluded: `powershell_script.txt`, ignored `artifacts/` diagnostics/screenshots, `.next/`, `node_modules/`, local environment files, credentials and disposable PostgreSQL resources. No schema, historical migration, dependency manifest or lockfile changes are included. No business-name/ID exclusion configuration exists.

Stage only these explicit paths after owner review. Do not use blanket `git add .` or `git add -A`. Review [directory participation and staged rollback](DIRECTORY_PARTICIPATION.md) before deployment: worker notice/reacceptance review and a retained reader-compatible checkpoint are required. Retention and external indexing remain in their existing configured state.
