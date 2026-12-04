# Production acceptance failures: scoped corrections and remaining verification

Baseline deployment: `a54dcca502ef47a102c4186a808e532bf3fab075`. Authorized scope: logo-screening recovery, concise customer service pricing, and customer address validation. The owner subsequently authorized separate city, state, and ZIP fields. No account deletion, Checkout activation, RF/RFL change, unrelated dashboard redesign, or schema/migration change is included.

## 1. Logo screening

Confirmed defects in the old implementation:

- A timeout while `createWorker()` was unresolved deferred cleanup and `busy=false` until that same unresolved operation settled. A controlled initialization stall reproduced a 503 followed by permanent 429 admission failures. An engine initialization that never settled could strand the screening lock and its native thread.
- OCR/WASM and image processing shared the application process. Admission rejected every request above 320 MiB process RSS. Process-wide retained memory could therefore reject legitimate retries independently of the image. Thread termination does not provide an OS-process memory boundary.
- A comparison under the hard 512 MiB Windows private-commit budget exhausted memory before completing the old sequence. This is not an exact reproduction of the owner's successful first upload on Linux, and is not claimed as one.

The original image was read locally only. It was not copied to artifacts, committed, uploaded to a provider, or used to change Bob's Burgers. The precise production trigger (initialization timeout, retained RSS, engine failure, concurrent admission, or container OOM) still requires the logs below.

Correction: one credential-free, disposable Node subprocess per scan. The parent retains the subprocess handle before OCR starts, enforces a 25-second deadline and conservative combined-memory budget, kills failed/timed-out scans, and admits another scan only after the process `close` event. Every native OCR thread and WASM allocation exits with that subprocess. The child performs the same QR/contact-pattern, rotation, confidence, image, and metadata protections, using local models and no OCR cache files. Screening completes before persistence or public storage. No paid service, new dependency, or additional service/container was added.

Owner logo upload/removal client state, authentication, CSRF, tenant checks, size/type validation, re-encoding, historical-media retention, and rate limits remain. Owner logo uploads do not consume Turnstile tokens. The builder already reset its file input and uploading state in `finally`; those controls were not redesigned.

Local evidence:

- Old initialization stall reproduced the stranded lock.
- New unit tests cover spawn/IPC errors, initialization timeout, memory excess, concurrency, contact rejection, and delayed process closure. A real stalled subprocess is killed before a real legitimate OCR retry succeeds.
- Three exact local upload, save, remove, original-photograph rejection, and legitimate upload/save cycles passed under a hard aggregate 512 MiB Windows Job Object limit, with a loaded-parent floor. Peak private commit: 487 MiB; observed combined application/OCR RSS: about 420 MiB. Historical legitimate media remained, rejected media did not persist, and every legitimate retry succeeded.
- The original photograph was rejected for insufficient clarity. It was not confidently recognized as prohibited contact text. Reliable handwriting recognition is still limited; no comprehensive-screening claim is made.
- Windows private commit is not Linux cgroup RSS, and CPU was not constrained to Render's allocation. Docker/Linux execution was unavailable. Actual Render 512 MiB/cgroup/CPU behavior remains a required production acceptance check.
- Production tracing includes the child entry point, screening engine, local English model, WASM assets, and Sharp native dependency. No original image is packaged.

## 2. Service presentations

Discovery still called the lengthy transaction-oriented `servicePriceLabel()` and separately rendered `Free quote before appointment booking`. That was the confirmed source of the remaining platform-generated explanations.

Discovery, public websites, and the shared preview now use a concise public-card price formatter: fixed amount; estimated-price-range label and en dash; or `Custom quote required.`. The redundant discovery paragraph and quote-form booking-fee sentence are removed. No discovery control is added. Service names, existing optional descriptions, fulfillment, duration, actions, classes, themes, and layout are preserved.

The transaction formatter and disclosures remain in booking review, accepted quote/booking terms, Checkout, confirmations, financial snapshots, and worker jobs. Historical pricing and financial gates are unchanged.

## 3. Customer addresses

The owner's supplied test input lacked locality/ZIP information and duplicated its apartment token. That is evidence of incomplete input, not proof of a provider outage or proof that a complete residential address was rejected. The exact private provider response was unavailable. The address was not put in this report, fixtures, or Git.

Separately, a false rejection was reproduced with provider fixtures: the adapter applied the precision threshold to every candidate and rejected the response if a secondary fallback was weak, even when a precise candidate was available.

Corrections:

- Separate street/apartment, city, state, and ZIP fields in customer mobile quote and service-booking forms, using existing form styling. Storefront forms do not request these fields. Full state names and postal abbreviations are accepted.
- Structured quote components are validated server-side and combined into the existing private address string. Booking keeps its existing private-address persistence contract. No historical record or database column is changed.
- Incomplete input is rejected before a provider request. Duplicate apartment tokens are normalized without inventing locality. Explicit supplied ZIP mismatches remain rejected.
- Customer candidate selection considers only existing allowed street-level types with accuracy at least 0.9, a house number/street, finite coordinates, supported country, and matching supplied ZIP. Distinct qualifying canonical addresses remain ambiguous. ZIP-centroid/place/street-center/nearest-rooftop fallbacks are not admitted for service addresses. Private operating-address verification with explicit context and public geography certification retain their existing strict rules.
- Provider HTTP request/configuration failures are classified as provider errors, not invalid customer addresses. Empty matches, insufficient precision, ambiguity, postal mismatch, and outside-area decisions remain distinct. Logs contain only sanitized code/count/accuracy-type information, never raw address, coordinates, provider body, or credential.

Local integration evidence: an eligible complete mobile address with a precise result plus a weak fallback persisted a free quote and dispatched its durable notification through the test transport. Incomplete fields, insufficient precision, out-of-area coordinates, and provider authorization failures rejected without quote persistence or notification. No real provider delivery or production quote was performed.

Live diagnostics were authorized, but the existing Geocodio key and protected production access were unavailable. No live query was sent. The owner must supply a complete authorized address and existing provider access, or run the private diagnostic below. A live result still does not by itself prove worker-specific eligibility, quote persistence, or email delivery.

## Precise Render diagnostic collection

Use the existing production JobFray service, never RF/RFL. Do not change configuration, increase resources, restart services merely to hide the symptom, or submit diagnostic images through public logs.

1. Record the deployed commit and exact UTC start/end times of a controlled upload/removal/failure/retry sequence. Use an authorized test business; the agent must not modify Bob's Burgers.
2. Open **Logs** for that service and the relevant time window. Filter separately for `logo_screening_failure`, `logo_screening_process_exit`, `logo_screening_complete`, and `request_failed`. The older deployment does not emit the newer child-process events. Copy only sanitized event lines and references, including reason, phase, elapsed time, RSS/combined peak, exit code, and signal. [Render log explorer](https://render.com/docs/logging).
3. Open **Metrics** and capture memory and CPU for the same interval. Note the instance limit and restarts. [Render service metrics](https://render.com/docs/service-metrics). In **Events/Deploys**, record OOM/restart/exit events such as exit 137/SIGKILL. A missing sampled memory spike does not rule out OOM. [Render memory-exhaustion guidance](https://render.com/docs/troubleshooting-deploys).
4. If authorized Shell access is available, collect these read-only numeric/process diagnostics before and after the sequence. If a file is absent, report that; do not mount or change cgroups.

   ```sh
   ps -eo pid,ppid,rss,comm
   cat /sys/fs/cgroup/memory.current
   cat /sys/fs/cgroup/memory.max
   cat /sys/fs/cgroup/memory.events
   ```

   The cgroup files describe descendant memory usage, the hard limit, and OOM counters. They are diagnostic evidence, not settings to change. [Linux cgroup memory documentation](https://docs.kernel.org/admin-guide/cgroup-v2.html).
5. For the quote issue, filter the same service's logs for `jobfray.geocoding.failure` / `jobfray.geocoding.result`. Record only code, result/eligible counts, best accuracy, and precision types when available. Do not export complete provider responses.
6. In the browser Network panel, record only `/api/media` or quote-submit status, duration, sanitized error/code/reference, and UTC time. Do not export a HAR: it can contain cookies, address fields, photo/base64 data, and tokens. Do not share request bodies, authorization headers, provider secrets, or precise coordinates.
7. After deployment, repeat with a complete eligible address, an outside-area address, and controlled provider failure only in an isolated authorized environment. Confirm the free quote exists, its worker notification outbox reaches `SENT`, and the existing email provider reports delivery to an authorized test recipient. Use existing authenticated operational views. Never label a queued/mock notification as a real delivery.

## Private Windows geocoder diagnostic (owner-run only)

This makes at most one request to the existing provider using the existing key. It does not create a quote, hold, payment, or appointment. Use the complete one-line address in the owner-controlled local file; this file is a diagnostic input, not the website form. Obtain the existing `GEOCODIO_API_KEY` privately from the authorized Render service's **Environment** page. Do not paste it into chat, a script file, history, or a report. Run in a private, non-recorded PowerShell session.

```powershell
$diagnosticAddressFile = Join-Path $env:USERPROFILE 'jf-test-address.txt'
$diagnosticAddress = (Get-Content -LiteralPath $diagnosticAddressFile -Raw -ErrorAction Stop).Trim()
if ($diagnosticAddress -match '[\r\n\x00]' -or $diagnosticAddress -notmatch '\b\d{5}(?:-\d{4})?(?:\s*,?\s*(?:USA|US|United States))?\s*$') {
    throw 'Use a complete one-line street/apartment, city, state, and ZIP address in the private file.'
}
$diagnosticKeySecure = Read-Host 'Existing Geocodio server key (hidden)' -AsSecureString
try {
    $diagnosticKey = [Net.NetworkCredential]::new('', $diagnosticKeySecure).Password
    $diagnosticUri = 'https://api.geocod.io/v2.1/geocode?country=USA&limit=2&q=' + [Uri]::EscapeDataString($diagnosticAddress)
    $diagnosticResponse = Invoke-RestMethod -Uri $diagnosticUri -Method Get -Headers @{
        Authorization = 'Bearer ' + $diagnosticKey
        Accept = 'application/json'
    } -TimeoutSec 8 -MaximumRedirection 0 -ErrorAction Stop
    $diagnosticAllowedTypes = @('rooftop','point','range_interpolation','place',
        'street_center','nearest_rooftop_match','intersection','county','state')
    $diagnosticSummary = @($diagnosticResponse.results | ForEach-Object {
        [pscustomobject]@{
            accuracy = $_.accuracy
            precision = $(if ($_.accuracy_type -in $diagnosticAllowedTypes) { $_.accuracy_type } else { 'other' })
            supportedCountry = ($_.address_components.country -eq 'US')
            hasHouseNumber = [bool]$_.address_components.number
            hasStreet = [bool]$_.address_components.street
        }
    })
    [pscustomobject]@{providerStatus=200;candidateCount=$diagnosticSummary.Count;candidates=$diagnosticSummary} |
        ConvertTo-Json -Depth 4
}
catch {
    $diagnosticStatus = $null
    if ($_.Exception.Response) { $diagnosticStatus = [int]$_.Exception.Response.StatusCode }
    [pscustomobject]@{providerStatus=$diagnosticStatus;outcome='Provider diagnostic failed; no raw exception/body printed.'} |
        ConvertTo-Json
}
finally {
    Remove-Variable diagnosticKey,diagnosticKeySecure,diagnosticAddress,diagnosticUri,diagnosticResponse `
        -ErrorAction SilentlyContinue
}
```

Only sanitized accuracy/type/presence results should be shared. A precise result is not permission to bypass server eligibility. Do not send real requests to Bob's Burgers for automated acceptance without separate explicit authorization.

## Validation and deployment

| Check | Result |
|---|---|
| TypeScript | Passed |
| Strict ESLint (zero warnings) | Passed |
| Prisma schema validation | Passed; no schema or migration change |
| Production webpack build | Passed; OCR runtime trace assets verified |
| Application regressions | 592/592 passed |
| PWA unit regressions | 38/38 passed |
| Disposable PostgreSQL quote acceptance | 22/22 passed; temporary cluster removed |
| Disposable PostgreSQL website acceptance | 13/13 passed; temporary cluster removed |
| HTTP compatibility and application smoke | Passed; isolated transports, no live providers |
| Responsive browser, public/preview/discovery/quote persistence | Passed; five axe scans, zero violations |
| Fulfillment, separate address fields, draft recovery, authentication browser checks | Passed; nine axe scans, zero violations |
| PWA Chromium browser checks | Passed; no physical installation claim |
| Synthetic real OCR benchmark | 16/16 expectations passed, including printed, handwriting-style, freehand, rotations, QR, and legitimate text |
| Original-photo lifecycle / hard 512 MiB process-tree acceptance | Three cycles passed; original rejected for clarity, every legitimate retry accepted |
| Live Render / geocoder / email delivery | Not verified; protected access/key and complete private address unavailable |

The first broad browser run timed out at its existing five-second overlapping-capacity poll while the full test load was running. An isolated rerun passed, including the new discovery assertions. No scheduling implementation or polling behavior was changed to conceal this result.

Final scope audit: the complete tracked diff and new-file inventory were reviewed against the three authorized defects and the owner's separate-address-field instruction. No application stylesheets, unrelated wording/layouts, financial gates, database schema/migrations, dependency manifests, RF/RFL files, or account records changed. An incidental equivalent Unicode-source edit to grouped business hours was removed during the audit. No unrelated application defect was corrected.

This commit is for manual deployment: authorized Render deployment access is unavailable. Production acceptance still requires the original-photo lifecycle under the actual Linux 512 MiB allocation, sanitized logs, a complete eligible private address/live geocoder result, successful quote persistence, and actual worker email delivery. Local/mocked results do not establish production resolution.

## Exact changed-file inventory and scope mapping

| File | Authorized correction |
|---|---|
| `app/find/page.tsx` | 2: concise service pricing or renderer assertions |
| `components/core/QuoteRequestForm.tsx` | 2 and 3: remove pricing sentence; separate private address fields |
| `components/core/RequestForm.tsx` | 3: address fields, precision/provider handling, or regression evidence |
| `components/core/ServiceAddressFields.tsx` | 3: address fields, precision/provider handling, or regression evidence |
| `components/core/SiteView.tsx` | 2: concise service pricing or renderer assertions |
| `docs/PRODUCTION_ACCEPTANCE_FAILURES.md` | 1-3: focused regression evidence / implementation report |
| `lib/core/discovery-contract.ts` | 2: concise service pricing or renderer assertions |
| `lib/core/logo-screening-engine.cjs` | 1: logo lifecycle, process packaging, or regression evidence |
| `lib/core/logo-screening-engine.d.cts` | 1: logo lifecycle, process packaging, or regression evidence |
| `lib/core/logo-screening.ts` | 1: logo lifecycle, process packaging, or regression evidence |
| `lib/core/quotes.ts` | 3: address fields, precision/provider handling, or regression evidence |
| `lib/domain/customer-address.ts` | 3: address fields, precision/provider handling, or regression evidence |
| `lib/domain/website-presentation.ts` | 2: concise service pricing or renderer assertions |
| `lib/integrations/geocodio.ts` | 3: address fields, precision/provider handling, or regression evidence |
| `next.config.ts` | 1: logo lifecycle, process packaging, or regression evidence |
| `scripts/eight-corrections-browser.mjs` | 2: concise service pricing or renderer assertions |
| `scripts/four-corrections-browser.mjs` | 3: address fields, precision/provider handling, or regression evidence |
| `scripts/logo-resource-acceptance.ps1` | 1: logo lifecycle, process packaging, or regression evidence |
| `scripts/logo-resource-gate.mjs` | 1: logo lifecycle, process packaging, or regression evidence |
| `scripts/logo-resource-sequence.ts` | 1: logo lifecycle, process packaging, or regression evidence |
| `scripts/logo-screening-child.cjs` | 1: logo lifecycle, process packaging, or regression evidence |
| `tests/fixtures/logo-hang.cjs` | 1: logo lifecycle, process packaging, or regression evidence |
| `tests/free-quotes.test.ts` | 3: address fields, precision/provider handling, or regression evidence |
| `tests/geocodio.test.ts` | 3: address fields, precision/provider handling, or regression evidence |
| `tests/logo-lifecycle.test.ts` | 1: logo lifecycle, process packaging, or regression evidence |
| `tests/production-acceptance.test.ts` | 1-3: focused regression evidence / implementation report |

Mobile screenshots (local ignored artifacts): `artifacts/four/browser/published-address-fields-390.png`, `artifacts/four/browser/preview-address-fields-390.png`, `artifacts/eight/browser/marketplace-390.png`, and `artifacts/eight/browser/approved-body-390.png`. No owner photograph or private service address is in these screenshots.
