# Production account inventory: Windows PowerShell and Render Dashboard

This procedure collects information only. It does not authorize or perform account deletion, role creation, privilege changes, database resets, migration execution, or production configuration changes. RF and RFL remain outside scope.

Use an existing authorized read-only/inventory login when available. Do not create a login or broaden permissions for this task. The collection session and SQL transaction explicitly require read-only operation. If access or SELECT permissions are unavailable, stop and report the blocker.

## 1. Identify the production resources in Render

1. Sign in to the authorized Render workspace. Select the existing **production JobFray web service**, not RF, RFL, a preview, or a staging service. Record its service name/ID and deployed commit privately.
2. Open **Environment**. Locate `JOBFRAY_ADMIN_EMAILS`. Inspect only this value and its source environment group if inherited. Do not edit, save, rotate, or dump environment variables. Keep the comma-separated administrator allowlist in owner-controlled private storage; it is not inferred from business names or account activity. Render documents service environment configuration on its [Environment page](https://render.com/docs/configure-environment-variables).
3. If the saved value and running configuration might differ, use the same production service's **Shell** page to inspect only the running allowlist with the command below. Shell access depends on service type/plan. Do not run `env`, `printenv`, or print `DATABASE_URL`. [Render shell access](https://render.com/docs/ssh).

   ```sh
   node -e 'const v=process.env.JOBFRAY_ADMIN_EMAILS;if(!v || !v.trim()){console.error("Administrator allowlist unavailable; stop.");process.exit(1)}process.stdout.write(v+"\n")'
   ```

   This prints only administrator email addresses into the authorized private shell session. Do not copy its output into Git, public logs, screenshots, or a public report. If unavailable or empty, administrator preservation cannot yet be certified.
4. Identify the existing production Postgres resource associated with this service. Open that database's **Info** page (or **Connect > External** when shown). Read the external **hostname**, **port**, **database**, and **username** separately. Use the existing authorized login's password only at the masked client prompt below. Do not copy the External Database URL or password-bearing PSQL Command into PowerShell, chat, reports, or history. External access must already be authorized; do not open database networking to the Internet for this procedure. [Render Postgres connection instructions](https://render.com/docs/postgresql-creating-connecting).
5. Separately record required operational/system identities with the owner. The administrator allowlist alone does not enumerate database roles, provider identities, or all historical administrative dependencies. Do not delete or alter any of them.

## 2. Collect the database inventory in Windows PowerShell

Run from the existing local JobFray checkout. PostgreSQL 17's client is already installed at the path below in this workspace's Windows environment. No new software or infrastructure is required.

Use a private, non-recorded PowerShell session; do not enable transcription or screen recording for the credential prompt. The password is entered through `psql -W`, not a command argument or `PGPASSWORD`. PostgreSQL cautions against password environment variables; see its [connection environment documentation](https://www.postgresql.org/docs/17/libpq-envars.html).

```powershell
Set-Location -LiteralPath 'C:\Users\acain\.codex\worktrees\jobfray-rebuild'
$inventoryPsql = Join-Path $env:ProgramFiles 'PostgreSQL\17\bin\psql.exe'
$inventorySql = (Resolve-Path -LiteralPath 'scripts\production-account-inventory.sql').Path
$inventoryCa = (Resolve-Path -LiteralPath 'prisma\certs\isrg-root-x1.pem').Path
if (-not (Test-Path -LiteralPath $inventoryPsql)) { throw 'Approved PostgreSQL client is unavailable.' }

# Unique private output directory, outside Git and cloud-synced project directories.
$inventoryFolder = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) `
    ('JobFray\account-review-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
New-Item -ItemType Directory -Path $inventoryFolder -ErrorAction Stop | Out-Null
$inventoryWindowsUser = [Security.Principal.WindowsIdentity]::GetCurrent().Name
& icacls.exe $inventoryFolder /inheritance:r /grant:r `
    "${inventoryWindowsUser}:(OI)(CI)F" 'SYSTEM:(OI)(CI)F' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Private output permissions could not be applied; stop.' }

# Enter individual fields privately; do not paste a URL or password here.
$inventoryDbHost = Read-Host 'External production database hostname'
$inventoryDbPort = Read-Host 'External production database port'
$inventoryDbName = Read-Host 'Production database name'
$inventoryDbUser = Read-Host 'Authorized inventory database username'
$inventoryOutput = Join-Path $inventoryFolder 'account-inventory.txt'

$inventoryEnvNames = @('PGSSLMODE','PGSSLROOTCERT','PGOPTIONS',
    'PGCONNECT_TIMEOUT','PGAPPNAME','PGCLIENTENCODING')
$inventoryPreviousEnv = @{}
foreach ($inventoryEnvName in $inventoryEnvNames) {
    $inventoryPreviousEnv[$inventoryEnvName] =
        [Environment]::GetEnvironmentVariable($inventoryEnvName, 'Process')
}
try {
    $env:PGSSLMODE = 'verify-full'
    $env:PGSSLROOTCERT = $inventoryCa
    $env:PGOPTIONS = '-c default_transaction_read_only=on -c search_path=public -c lock_timeout=3000'
    $env:PGCONNECT_TIMEOUT = '10'
    $env:PGAPPNAME = 'jobfray_account_inventory_readonly'
    $env:PGCLIENTENCODING = 'UTF8'

    # A masked password prompt appears. The SQL ends with ROLLBACK.
    & $inventoryPsql -X -W -h $inventoryDbHost -p $inventoryDbPort `
        -U $inventoryDbUser -d $inventoryDbName -v ON_ERROR_STOP=1 `
        -f $inventorySql -o $inventoryOutput
    if ($LASTEXITCODE -ne 0) { throw 'Inventory failed; keep any partial output private and stop.' }
}
finally {
    foreach ($inventoryEnvName in $inventoryEnvNames) {
        [Environment]::SetEnvironmentVariable($inventoryEnvName,
            $inventoryPreviousEnv[$inventoryEnvName], 'Process')
    }
}
Get-FileHash -LiteralPath $inventoryOutput -Algorithm SHA256
```

The existing checked-in trust anchor is also used by JobFray's verified production database connection. TLS must validate both certificate trust and hostname. If this fails, stop for certificate review; do not use `sslmode=disable`, bypass validation, or change the trust anchor as part of inventory collection. PostgreSQL documents [`verify-full`](https://www.postgresql.org/docs/17/libpq-connect.html#LIBPQ-CONNECT-SSLMODE).

The output contains account email addresses and IDs. Keep it private. The SQL locates candidate Bob's Burgers businesses, lists accounts and dependencies, inspects foreign keys/table coverage, and rolls back. A name match is only a candidate, not authorization to designate a preservation target. The database identity must match the production resource selected in Render.

## 3. Save the administrator allowlist without putting it in history or plaintext files

In the same PowerShell session, paste only `JOBFRAY_ADMIN_EMAILS` from the authorized Render page/runtime check into the hidden prompt. Do not paste any database credential.

```powershell
$inventoryAdminValue = Read-Host 'Production JOBFRAY_ADMIN_EMAILS (hidden)' -AsSecureString
$inventoryAdminFile = Join-Path $inventoryFolder 'administrator-allowlist.dpapi.txt'
try {
    $inventoryAdminEncrypted = ConvertFrom-SecureString $inventoryAdminValue -ErrorAction Stop
    Set-Content -LiteralPath $inventoryAdminFile -Value $inventoryAdminEncrypted -Encoding ASCII -ErrorAction Stop
}
finally {
    Remove-Variable inventoryAdminValue,inventoryAdminEncrypted -ErrorAction SilentlyContinue
}
```

Run this in the owner's normal signed-in Windows user profile. If DPAPI fails (for example, in an unloaded service/impersonation profile), stop; do not substitute plaintext storage. On Windows, `ConvertFrom-SecureString` without a supplied key uses the current Windows user's DPAPI protection. Keep this file on that user's protected machine; do not send it as though it were a portable decrypted allowlist. See [Microsoft's command documentation](https://learn.microsoft.com/powershell/module/microsoft.powershell.security/convertfrom-securestring).

The owner can decrypt it locally, only when matching the private inventory to administrator accounts:

```powershell
$inventoryAdminSecure = Get-Content -LiteralPath $inventoryAdminFile -Raw -ErrorAction Stop | ConvertTo-SecureString -ErrorAction Stop
try {
    $inventoryAdminPlain = [Net.NetworkCredential]::new('', $inventoryAdminSecure).Password
    $inventoryAdminEmails = @($inventoryAdminPlain.Split(',') |
        ForEach-Object { $_.Trim().ToLowerInvariant() } | Where-Object { $_ })
    if ($inventoryAdminEmails.Count -eq 0) { throw 'Administrator allowlist is empty; stop.' }
    # Match these addresses privately to the inventory's exact account IDs.
    # Do not print, export, or include credential values in a report.
}
finally {
    Remove-Variable inventoryAdminPlain,inventoryAdminSecure -ErrorAction SilentlyContinue
}
```

Only the allowlist is decrypted here; no database password or connection string is stored in this file. The email array remains private session data; close the private session after the review.

## 4. Produce the owner approval manifest; stop before deletion

The approval manifest must contain:

- Confirmed Bob's Burgers account ID and business ID, authenticated ownership evidence, canonical website address, and a preservation record for all services, drafts/published content, credentials, appointments, and history.
- Exact administrator account IDs matched to the running allowlist; required operational/system identities and database-role exclusions.
- Every other account ID/business ID, its dependent records, and an explicit keep/review/delete proposal. Include protected financial, audit, quote, appointment, reconciliation, and legacy dependencies. Unknown dependencies block eligibility.
- Database/service identity, inventory timestamp, query/output checksums, and coverage of legacy tables and JSON references, not just FK counts.
- A fresh recovery backup with verified disposable restore before any destructive operation, followed by exact final owner approval.

Do not put credentials, connection strings, password hashes, tokens, private addresses, or provider secrets in the approval report. Share private account IDs/emails only through the owner-approved review channel. This collection is not a verified backup and does not approve deletion. Follow [the existing cleanup procedure](PRODUCTION_ACCOUNT_CLEANUP.md) for the remaining gates. No accounts are to be deleted now.
