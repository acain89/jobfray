# Assignment 29 incremental release inventory

Base: `53d6a2ec5210bca408fb1e239ba5c13c6db7f0ef`. This inventory is incremental to that commit; all prior 28 assignments remain in the base. Initial working tree contained only untracked `powershell_script.txt`. Nothing is staged, committed, pushed or deployed.

**55 release entries:** 44 modified and 11 new. No deletions.

| Status | Path |
|---|---|
| Modified | `README.md` |
| Modified | `docs/ACCOUNT_DELETION_REFUND_PROTECTION.md` |
| Modified | `docs/DIRECTORY_PARTICIPATION.md` |
| New | `docs/EMAIL_REUSE_AND_ADMINISTRATOR_RECOVERY.md` |
| Modified | `docs/PROVIDER_CONFIGURATION.md` |
| Modified | `docs/RELEASE_FILE_INVENTORY.md` |
| Modified | `docs/RENDER.md` |
| Modified | `lib/core/abuse.ts` |
| Modified | `lib/core/account-deletion.ts` |
| New | `lib/core/account-email.ts` |
| Modified | `lib/core/administration.ts` |
| New | `lib/core/administrator-identity.ts` |
| Modified | `lib/core/appointments.ts` |
| Modified | `lib/core/booking.ts` |
| Modified | `lib/core/business.ts` |
| Modified | `lib/core/configuration.ts` |
| Modified | `lib/core/documents.ts` |
| New | `lib/core/email-recipient.ts` |
| Modified | `lib/core/email-verification.ts` |
| Modified | `lib/core/financial-worker.ts` |
| Modified | `lib/core/model.ts` |
| Modified | `lib/core/operational-admin.ts` |
| Modified | `lib/core/receipt-capability.ts` |
| Modified | `lib/core/refund-authorization.ts` |
| Modified | `lib/core/reviews.ts` |
| Modified | `lib/core/security.ts` |
| Modified | `lib/core/worker-notifications.ts` |
| Modified | `lib/core/worker-transition.ts` |
| Modified | `lib/integrations/configuration.ts` |
| Modified | `lib/integrations/notifications.ts` |
| New | `scripts/administrator-browser-fixture.mjs` |
| New | `scripts/administrator-fixture-preload.mjs` |
| New | `scripts/administrator-identity.mjs` |
| Modified | `scripts/dashboard-public-browser.mjs` |
| Modified | `scripts/dec21-refinements-browser.mjs` |
| New | `scripts/email-reuse-browser.mjs` |
| Modified | `scripts/final-interface-browser.mjs` |
| Modified | `scripts/final-production-dec20-browser.mjs` |
| Modified | `scripts/financial-hardening-browser.mjs` |
| Modified | `scripts/isolated-local-server.mjs` |
| Modified | `scripts/worker-dashboard-browser.mjs` |
| Modified | `scripts/worker-onboarding-postgres.mjs` |
| Modified | `tests/account-deletion-refunds.test.ts` |
| New | `tests/administrator-fixture.ts` |
| New | `tests/administrator-inspection.test.ts` |
| Modified | `tests/appointment-fixtures.ts` |
| Modified | `tests/appointments.test.ts` |
| Modified | `tests/core.test.ts` |
| Modified | `tests/customer-abuse.test.ts` |
| New | `tests/email-reuse.test.ts` |
| Modified | `tests/financial-hardening.test.ts` |
| Modified | `tests/provider-fixtures.ts` |
| Modified | `tests/stabilization.test.ts` |
| Modified | `tests/website-builder.test.ts` |
| Modified | `tests/worker-transition.test.ts` |

## Exclusions and deployment requirements

`powershell_script.txt` remains untracked and excluded. Also exclude `artifacts/`, `.next/`, `node_modules/`, local PostgreSQL clusters, screenshots, diagnostic logs, temporary fixture stores, environment files and credentials. No schema, historical migration SQL, migration approval baseline, lockfile or immutable policy archive is changed. No database migration or new service is required.

Review [email reuse and independent administrator recovery](EMAIL_REUSE_AND_ADMINISTRATOR_RECOVERY.md) before release. New private administrator ID pins are required for interactive administration; email allowlisting alone grants nothing. Stage the compatible release with email reuse 0, drain old processes, retain a compatible rollback artifact, then explicitly activate email reuse 1 and independently provision the fresh verified administrator ID. Preserve previous policy writer and paused geographic writes for the current checkpoint. Retention and indexing remain unchanged.

The new browser administrator helpers are explicit test-process-only operator fixtures, not application grant endpoints. The read-only administrator identity script is included for trusted Render Shell recovery after deployment. Test artifacts and fixture pin files are not release entries.

Review-policy follow-up: the complete worker-dashboard browser suite now passes with 44 accessibility/overflow scans and no page errors. Outdated public-review-section assertions were replaced with Terms-aligned absence, directory-rating moderation and privacy checks; previously unreached assertions completed. No production review presentation or policy changed. The incremental inventory remains 55 entries (44 modified, 11 new); this follow-up changes only the already-listed browser script, this inventory and the recovery runbook. Production activation remains subject to the documented staged procedure.
