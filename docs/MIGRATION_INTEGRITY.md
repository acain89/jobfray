# Migration integrity: Assignment 2

Local investigation and isolated verification only; no existing database or migration ledger was accessed or changed. Historical SQL and `baseline.json` remain byte-identical to HEAD. This document supplements the older Phase 6B runbook's now-outdated migration counts.

## Evidence and provenance

All 15 HEAD blobs and current working-tree SQL files use LF. All six current-path introduction-commit SQL blobs are also byte-identical to the current LF files. The original builder hashes raw working-tree bytes without a line-ending contract. Current system Git configuration is core.autocrlf=input; the historical generator's machine configuration is not recorded, so its exact checkout configuration cannot be proven. Six original approved baseline checksums instead identify the exact CRLF representation. For each of these six, replacing LF with CRLF reproduces the approved SHA-256 exactly; no other bytes differ. The other nine checksums already match LF. The complete approved baseline SHA-256 is `8711c99261f510d78b4d82cd8a2b7559d0fb0ea564639005d89a03966e66266e`.

| Migration | Original approved CRLF SHA-256 | HEAD/working-tree LF SHA-256 | First commit at current path |
| --- | --- | --- | --- |
| `20261124000100_four_mode_foundation` | `af1469a17cbee1d604f5806e0e46a185cfdb5c9f98cbf48fdd1ae72bedaf25f7` | `4cb732e0ac0c1f6d98adc2a76693f1396bcdb197a3ac2f5773b3a37984423140` | `40a1f60d6934dacd831a12fcc7cdff0fe0f24d99` |
| `20261124000200_persistence_hardening` | `809f557ca5a7a41a6a563ea1813181271016ed7081e923654bcbd963a9b7b867` | `aec5763816c05641f37d8a9dc34733ad86bf4953d959fd6aa3843f9a3906686c` | `40a1f60d6934dacd831a12fcc7cdff0fe0f24d99` |
| `20261124000300_provider_operations_and_discovery` | `5baec47d61fe8a8370da4a427ea7097de6e7a8bf850483653017764613bb9d36` | `280cdec547f14a2c02fda7aa51595090c342cd6315f8b8f8cace8cc34bc574be` | `9edc0e791d08b1ccb12ce4515b4d48eea5effbce` |
| `20261124000400_browser_request_capabilities` | `d654fcaca6f9a240bc12adf49749fb9e8169e22bf4918b868f73d85a7d716c80` | `0d1db7ad0beaa3573a2c60b9a8d57ba35cb43a1c694213c5b654a5ad235a1912` | `55a82829cea4350f203d10d9d1becf98044cdadb` |
| `20261127000200_service_catalog_v2` | `a5a1697a94d752f6aa6c579dd2472914e26a70c901ffab0ef1e844226d51b2d1` | `910072e987e61969698d65d867f5773936c9b6295817e1647e33f9ede1030dea` | `a6f6b3a17d11cce9622916550999add156dddaff` |
| `20261127000300_worker_onboarding_v2` | `3b7def9a2d37819c37b03b6b9f18ed255806c2b458e43f04b406df3e2e033ab5` | `f889fa5241263acb796d2522bc987430894b24c0c082203593052a7cb96260a5` | `679c9ba604c4101e5ca570185ba758cd935680c3` |

The foundation's `git log --follow` additionally reaches `16c50ae` (2026-11-23), before the current-path `40a1f60` hardening commit. Current-path introduction does not imply original authorship. Inspect each exact blob using `git show <commit>:prisma/migrations/<name>/migration.sql` with binary-safe output; do not use PowerShell's text redirection to establish byte identity.

Repository approval evidence is the existing baseline and its accompanying owner runbook/report, introduced in `c5dcbfe0ae010a3fa3f835aa64652fdc8a344afb` (2026-11-24). Later explicit fixture extensions are `0209ccf`, `a6f6b3a`, `679c9ba`, `abf7174`, `f20ba90`, `d57e90f`, `f8e7919`, and `0041b6f`. Git evidence proves what this repository pinned, not what a particular production deployment applied. No claim of live owner approval or live ledger identity is made. No fixture was regenerated or silently approved here.

Five approved full PostgreSQL function rows also contain CRLF inside `pg_get_functiondef`: `jf_refresh_directory`, `jf_service_cents`, `jf_service_offering`, `jf_service_price`, and `jf_snapshot_service_price`. Their exact full-row CRLF and LF SHA-256 values, argument signatures and source boundaries are pinned in `migration-line-endings.json`. Only these exact rows can alias to LF during comparison; every other catalog field and function body remains strict. Appended whitespace or modified SQL is rejected.

## Cross-platform correction

`.gitattributes` pins LF only for migration SQL, schema, baseline and the explicit line-ending identity manifest. It does not normalize unrelated files. Tests construct fresh Git checkouts with `core.autocrlf=true` and `false` and assert identical LF bytes. Windows and Linux Git obey the same attributes; actual Linux runtime execution remains an external check.

The shared verifier requires the unchanged baseline digest, exact migration name/order, and one of the explicitly evidenced byte hashes for each affected migration. It independently reconstructs CRLF from LF and verifies the original identity. Mixed endings, arbitrary alternate hashes, unexpected order, and SQL edits fail. Fresh initialization records the actual file hash. Existing ledgers may retain the exact historical approved CRLF hashes. No ledger UPDATE or Prisma resolve is used. Existing SQL is never rewritten. The original baseline builder now refuses to overwrite an existing baseline; acceptance runners cannot append approvals.

## Existing deployment verification: read only

Before deployment, an authorized operator must obtain: the deployed commit/release identity; original migration artifacts or controlled deployment receipts; a read-only export of all `_prisma_migrations` names, checksums, completion/rollback/step fields; PostgreSQL version; and a catalog-only snapshot using the existing `scripts/phase6b/catalog.sql`. Preserve these in the protected operations evidence store. Verify backup/restore readiness separately. Do not expose connection strings in command history, logs or this report.

Using the existing approved TLS/credential channel and a read-only role, run `scripts/phase6b/read-migration-identities.sql`. It begins a READ ONLY transaction, uses 10-second statement and 1-second lock timeouts, and returns ledger evidence only. Expect exactly one `EXACT_REVIEWED_IDENTITY` row per deployed migration; missing suffixes require explicit release sequencing review, not automatic repair. Unexpected, duplicate, incomplete or unrecognized rows stop deployment. Compare catalog snapshots through the same exact-alias verifier. A different checksum requires independently approved original artifacts and investigation; do not add it to the allowlist merely to pass.

Do not run the initializer against a populated production database: its empty/prefix and catalog safeguards are for provisioning, and it may perform DDL when authorized. Do not rewrite applied SQL, reset, run db push, edit the ledger, or invoke migrate resolve to conceal drift. Rollback of application code must retain support for the existing schema and both evidenced identities.

## Disposable acceptance

`node scripts/worker-onboarding-postgres.mjs --appointments` replays all 15 boundaries, preserves historical financial hashes, compares schema/catalog, then runs restricted-role appointment tests. `--retention` covers native retention/reference/lease behavior. `--payments` runs Assignment 1 recovery against native constraints. Every run owns a new loopback cluster, nonce, role and temporary directory, and verifies ownership before removal. `--fail-after-start` deliberately fails after startup to test the same finally cleanup path. No application DATABASE_URL is inherited. The runner's PostgreSQL binary path is currently Windows-specific; checksum verification itself is platform-independent.
