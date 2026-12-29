# Assignment 28 incremental release inventory

Base production compatibility checkpoint: `228477aeae5dd2df1c4540db744091ecb3b88331`.

This is the complete incremental working-tree inventory relative to that checkpoint. All previous 27 refinements are already included in the base and remain preserved. No files are staged, committed, pushed or deployed.

27 release entries:

| Git state | Path |
|---|---|
| `M` | `README.md` |
| `M` | `app/admin/page.tsx` |
| `M` | `app/api/core/route.ts` |
| `M` | `app/terms/page.tsx` |
| `??` | `app/terms/versions/2026-12-29/page.tsx` |
| `M` | `components/core/AccountDeletion.tsx` |
| `M` | `components/core/JobControls.tsx` |
| `M` | `components/core/OperationalConsole.tsx` |
| `??` | `docs/ACCOUNT_DELETION_REFUND_PROTECTION.md` |
| `M` | `docs/DIRECTORY_PARTICIPATION.md` |
| `M` | `docs/RELEASE_FILE_INVENTORY.md` |
| `M` | `lib/core/account-deletion.ts` |
| `M` | `lib/core/appointments.ts` |
| `M` | `lib/core/operational-admin.ts` |
| `M` | `lib/core/worker-dashboard.ts` |
| `M` | `lib/policies/booking-consent.ts` |
| `M` | `scripts/dec21-refinements-browser.mjs` |
| `M` | `scripts/phase3-smoke.mjs` |
| `M` | `scripts/policy-consent-browser.mjs` |
| `M` | `scripts/worker-onboarding-postgres.mjs` |
| `??` | `tests/account-deletion-refunds.test.ts` |
| `M` | `tests/customer-lifecycle.test.ts` |
| `M` | `tests/dec21-round2.test.ts` |
| `M` | `tests/mandatory-directory.test.ts` |
| `M` | `tests/policy-consent.test.ts` |
| `M` | `tests/public-discovery.test.ts` |
| `M` | `tests/public-experience.test.ts` |

Excluded: `powershell_script.txt` (preserved), ignored `artifacts/` logs/screenshots and disposable fixture output, `.next/`, `node_modules/`, environment files and credentials. No Prisma schema, historical migration, dependency manifest or lockfile changes are included.

Review [account deletion, policy compatibility and corrected-checkpoint rollout](ACCOUNT_DELETION_REFUND_PROTECTION.md) before owner-authorized staging/deployment. Do not use blanket staging. Existing indexing and retention settings remain unchanged.
