$ErrorActionPreference = 'Stop'
$inspectionPsql = Join-Path $env:ProgramFiles 'PostgreSQL\17\bin\psql.exe'
$inspectionCa = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\prisma\certs\isrg-root-x1.pem')).Path
if (-not (Test-Path -LiteralPath $inspectionPsql)) { throw 'PostgreSQL 17 psql is required.' }
$inspectionHost = Read-Host 'Authorized Render external PostgreSQL hostname (no URL)'
$inspectionPort = Read-Host 'Port (usually 5432)'
$inspectionDatabase = Read-Host 'JobFray production database name'
$inspectionUser = Read-Host 'Authorized read-only database username'
if ($inspectionHost -notmatch '^[a-zA-Z0-9.-]+\.render\.com$' -or $inspectionPort -notmatch '^\d{1,5}$' -or [int]$inspectionPort -gt 65535 -or [int]$inspectionPort -lt 1) { throw 'Use the authorized Render external hostname and valid port.' }
foreach ($inspectionValue in @($inspectionDatabase,$inspectionUser)) { if ($inspectionValue -notmatch '^[a-zA-Z0-9_.-]+$') { throw 'Enter individual connection fields, not a URL.' } }
$inspectionNames = @('PGPASSWORD','PGPASSFILE','PGSERVICE','PGSERVICEFILE','PGHOSTADDR','PGSSLMODE','PGSSLROOTCERT','PGOPTIONS','PGCONNECT_TIMEOUT','PGAPPNAME','PGCLIENTENCODING')
$inspectionPrevious = @{}
foreach ($inspectionName in $inspectionNames) { $inspectionPrevious[$inspectionName] = [Environment]::GetEnvironmentVariable($inspectionName,'Process') }
$inspectionSql = @"
\set ON_ERROR_STOP on
\pset pager off
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '3s';
SELECT jsonb_pretty(jsonb_build_object('readOnly',current_setting('transaction_read_only'),'serverVersion',current_setting('server_version'),'tls',(SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid())));
WITH b AS (SELECT id,"ownerId",slug,status,document FROM public."JfBusiness" WHERE slug='bobsburgers')
SELECT jsonb_pretty(jsonb_build_object(
 'slug',b.slug,'status',b.status,'revision',b.document->'revision','timeZone',b.document->'timeZone',
 'businessHours',b.document->'storefrontHours','schedulingResourceId',b.document->'schedulingResourceId',
 'legacyScheduling',jsonb_build_object('adoptedAt',b.document#>'{schedulingLegacy,adoptedAt}','services',(SELECT jsonb_agg(jsonb_build_object('offeringId',lc->'offeringId','resourceId',lc->'resourceId','durationMinutes',lc->'durationMinutes','bufferBefore',lc->'bufferBefore','bufferAfter',lc->'bufferAfter','noticeMinutes',lc->'noticeMinutes')) FROM jsonb_array_elements(coalesce(b.document#>'{schedulingLegacy,services}','[]'::jsonb)) lc)),
 'savedSetup',(SELECT jsonb_build_object('completedAt',a.document#>'{onboarding,completedAt}','step',a.document#>'{onboarding,draft,step}',
 'primaryService',jsonb_build_object('name',a.document#>'{onboarding,draft,item,name}','duration',a.document#>'{onboarding,draft,item,duration}','before',a.document#>'{onboarding,draft,item,before}','after',a.document#>'{onboarding,draft,item,after}','notice',a.document#>'{onboarding,draft,item,notice}','fulfillmentOptions',a.document#>'{onboarding,draft,serving}'),
 'additionalServices',(SELECT jsonb_agg(jsonb_build_object('name',sc#>'{item,name}','duration',sc#>'{item,duration}','before',sc#>'{item,before}','after',sc#>'{item,after}','notice',sc#>'{item,notice}','fulfillmentOptions',sc->'serving')) FROM jsonb_array_elements(coalesce(a.document#>'{onboarding,draft,additionalServices}','[]'::jsonb)) sc),
 'availability',jsonb_build_object('capacity',a.document#>'{onboarding,draft,schedule,capacity}','hours',a.document#>'{onboarding,draft,schedule,hours}','businessHours',a.document#>'{onboarding,draft,schedule,storefrontHours}','open',a.document#>'{onboarding,draft,schedule,open}','close',a.document#>'{onboarding,draft,schedule,close}'),
 'legacyPrimaryDuration',a.document#>'{onboarding,legacyDraft,item,duration}','legacyBefore',a.document#>'{onboarding,legacyDraft,item,before}','legacyAfter',a.document#>'{onboarding,legacyDraft,item,after}') FROM public."JfAccount" a WHERE a.id=b."ownerId"),
 'publication',jsonb_build_object('hasPublished',b.document->'published' <> 'null'::jsonb,'draftEqualsPublished',b.document->'draft'=b.document->'published','schedulingStoredSeparately',true),
 'services',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',o.document->'name','active',o.document->'active','resourceId',o."resourceId",'configurations',(SELECT jsonb_agg(jsonb_build_object('mode',c->'mode','durationMinutes',c->'durationMinutes','bufferBefore',c->'bufferBefore','bufferAfter',c->'bufferAfter','noticeMinutes',c->'noticeMinutes','fulfillments',c->'fulfillments')) FROM jsonb_array_elements(o.document->'configurations') c WHERE c->>'mode'='SERVICE')) ORDER BY o.document->>'name'),'[]'::jsonb) FROM public."JfOffering" o WHERE o."businessId"=b.id),
 'resources',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'capacity',r.capacity,'hours',r.document->'hours') ORDER BY r.id),'[]'::jsonb) FROM public."JfResource" r WHERE r."businessId"=b.id),
 'notes',jsonb_build_array('Preview service and fulfillment selection are browser-local, not persisted. Select Fries when reporting UI results.','No separate travel-time field exists: inspect buffers and legacy total-duration adoption.','Offerings/resources/business hours are live records, not copies inside published content.')))
FROM b;
ROLLBACK;
"@
try {
 foreach ($inspectionName in @('PGPASSWORD','PGPASSFILE','PGSERVICE','PGSERVICEFILE','PGHOSTADDR')) { [Environment]::SetEnvironmentVariable($inspectionName,$null,'Process') }
 $env:PGSSLMODE='verify-full'; $env:PGSSLROOTCERT=$inspectionCa
 $env:PGOPTIONS='-c default_transaction_read_only=on -c search_path=public -c lock_timeout=3000'
 $env:PGCONNECT_TIMEOUT='10'; $env:PGAPPNAME='jobfray_schedule_readonly'; $env:PGCLIENTENCODING='UTF8'
 Write-Host 'psql will prompt privately for your password. No credentials or customer data are exported.'
 $inspectionSql | & $inspectionPsql -X -W --host=$inspectionHost --port=$inspectionPort --dbname=$inspectionDatabase --username=$inspectionUser --quiet --tuples-only --set=ON_ERROR_STOP=1
 if ($LASTEXITCODE -ne 0) { throw 'Read-only inspection failed. Do not broaden access or change production settings.' }
} finally {
 foreach ($inspectionName in $inspectionNames) { [Environment]::SetEnvironmentVariable($inspectionName,$inspectionPrevious[$inspectionName],'Process') }
}
