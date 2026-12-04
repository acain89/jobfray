# Production account-cleanup procedure

Status: blocked by unavailable authorized production database and Render access. No account has been selected for deletion. No production account, business, media asset, financial row, or appointment was changed. No fresh production backup was created or claimed verified.

## Required inventory and preservation manifest

Run `scripts/production-account-inventory.sql` using an authorized read-only identity. Keep its account/email output in protected operational storage, outside Git and public artifacts. It is a repeatable-read, read-only transaction with a statement timeout and an explicit rollback.

The name search returns candidates only. The owner must identify the exact Bob's Burgers business ID and its owning account ID. Cross-check the authenticated workspace, canonical website address, verified account email, services, and complete configuration. Do not select a preservation target by fuzzy name alone. Preserve all records associated with the confirmed owner, including credentials, onboarding, tokens/sessions needed for continued access, business settings, services, media, published/draft content, geography, notifications, obligations, and historical records.

Inventory every other account and business. Also inventory legacy `User`/worker identities when present, all FK relationships, operational service identities, and the configured administrator allowlist (`JOBFRAY_ADMIN_EMAILS`). Administrator identities cannot be inferred from the public site. Treat unmapped tables or dependencies as blockers.

For each account, record exact account/business IDs, verification status, administrator/system classification, every dependent row count, and an eligibility reason. Any request, payment, snapshot, refund, confirmed appointment, hold, immutable audit, reconciliation operation, legal hold, required notification evidence, or protected legacy reference requires retention/review. Do not bypass an FK, trigger, retention restriction, or protected-role restriction to achieve the requested account count. Retain protected identities/dependencies and report the exception; anonymization or a new deactivation mechanism requires separate authorization.

## Fresh recovery backup before any destructive work

1. Confirm the exact production database identity, schema, migration checksums, and current application commit. Record a signed inventory timestamp and the proposed allowlist of row IDs.
2. Create a fresh full custom-format `pg_dump` using the authorized connection service/secret mechanism. Do not place a credential-bearing URL in command arguments, logs, or this repository. Store the encrypted backup in owner-controlled recovery storage with restricted access.
3. Record a SHA-256 checksum, inspect `pg_restore --list`, and restore the complete dump into a disposable isolated database. Verify constraints, historical migrations, protected financial/audit hashes, and the complete preserved business/account/service/media metadata. Merely listing a dump is not a verified recovery backup.
4. Verify recovery of Bob's Burgers' credentials and authorization state without printing password hashes, sessions, or tokens. Verify its service/configuration/content fingerprints and its business/account relationship. Do not publish, send email, invoke providers, or create real appointments/payments from the restored environment.

## Final owner confirmation and execution

Present the exact production preservation IDs, administrator/system exclusions, proposed account IDs, dependent row IDs/counts, protected-record exceptions, verified recovery evidence, and the transactional SQL for final owner confirmation. Approval of this general procedure is not approval to delete unknown accounts.

Only after that confirmation, use a separately reviewed, explicit-ID allowlist transaction aligned with the live schema. Re-read and lock preservation targets and deletion candidates, compare fingerprints/counts with the approved manifest, and abort on any drift or unknown dependency. Delete only approved, unprotected records in FK order. There must be no database reset, truncation, cascade shortcut, migration reset, role-grant workaround, or disabling of integrity/retention triggers. Application account deletion may legitimately be blocked by immutable audit/history dependencies; do not remove those records to make deletion succeed.

Commit only when all assertions hold. Verify exact removed and retained IDs, FK integrity, protected financial/audit hashes, and the owner's ability to sign in, resume/edit its website, and access existing services and appointments. Keep the backup and protected execution evidence under the existing retention policy. Re-enable only any previously authorized operational mode; do not change financial gates or Auto-Deploy.

## Current proposed deletion inventory

| Category | Actual production IDs | Proposed deletion |
| --- | --- | --- |
| Bob's Burgers account and business | Not accessible; not yet confirmed | None; preservation target must be confirmed first |
| Administrator/system identities | Not accessible | None; must be excluded |
| Accounts with financial/audit/appointment dependencies | Not accessible | None; must be retained or individually reviewed |
| Potentially removable test/empty accounts | Not accessible | None until inventory, backup verification, and final confirmation |

Approved deletions: **0**. Executed deletions: **0**. The exact production inventory, recovery backup, and final deletion SQL remain blocked by access and facts, not by assumed eligibility.
