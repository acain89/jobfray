# Final certification boundaries and owner decisions

Local fixtures cannot certify live database identities, permissions, payment outcomes, mail delivery, wildcard TLS, scheduler execution, backups or restoration. See [activation checklist](LAUNCH_ACTIVATION_CHECKLIST.md) and [exact cumulative inventory](RELEASE_FILE_INVENTORY.md). Keep destructive retention and indexing in their existing state. No production action is authorized by this document.

## Retention decisions still requiring approval

| Category | Current safeguard | Recommendation for owner review; not activated | Implications |
|---|---|---|---|
| Closed, unconverted quote attachments | No age-only destructive policy; converted/active requests and investigations protected | Define a short support/reopening period after an authoritative terminal state, then reference-checked provider deletion | Reduces personal-image storage; owner must decide whether reopening/support needs the original images |
| Failed notification bodies | Failed records excluded from ordinary sent-body redaction | Define retention after failure is resolved or support closes it, preserving status, delivery/idempotency evidence and financial records | Bodies may contain personal information; deleting unresolved delivery evidence harms support |
| Abuse-operation records | Logical blocking/report windows do not authorize physical deletion | Define resolution state and review period before a narrowly scoped redaction/deletion policy | Investigation and repeat-abuse evidence may need longer protection than an expired block |
| Uncertain historical assets | Missing/ambiguous ownership or references prevent destructive cleanup | Reconcile provider identifiers, business ownership and every active reference before approving deletion; no blanket age rule | Storage persists until reconciliation, but avoids another business's or a valid receipt's asset being deleted |
| Deleted-account or abandoned-onboarding media without proven eligibility | Financial, receipt, active-reference and investigation holds prevail | Review eligible samples using preview; approve only established operational-v1 scope; separately decide unclassified historical cases | Account closure does not authorize erasing financial evidence or bypassing active holds |
| Confirmed customer media | Existing receipt window and independently reissued capability remain authoritative | No new policy needed for corrected viewing: retain physical protection while authorized receipt access is live | An investigation can protect storage without granting public or customer viewing access |

No proposed period is represented as a statutory requirement. Obtain professional advice on applicable retention obligations and legal holds. Ordinary cleanup excludes transactions, refunds, payment operations, immutable audits, permanent receipt revocations and retired subdomains.

## Consent and historical appointments

Current policy versions impose cancellation strictly before appointment start. Historical archived text must remain immutable; earlier wording may require owner/legal interpretation for existing appointments. The application retains old acceptance evidence, snapshots, recovery identity and archive links. It does not establish that older customers accepted today's text. The final correction makes receipt navigation follow recorded consent; pre-consent records clearly link to current terms without inventing consent.

Before deploying a future writer version, ship readers that recognize it everywhere, including worker/recovery paths. Then activate the writer. Roll back only to a reader compatible with all already-written versions. Pause new Checkout when performing an incompatible rollout, but retain webhooks and financial recovery. Do not rewrite historical evidence or use a code rollback to pretend a provider action did not occur.

## Present operational constraints

* The 45-second worker budget is cooperative. Calls already in progress are awaited. Validate actual scheduler/proxy/process timeouts and provider latency; overlapping invocations must respect the durable lease. A terminated process relies on fenced lease recovery, not an in-memory retry.
* The default refund scan inspects 15 rows per minute invocation with a durable cursor. A synthetic 1,000-row future-backoff estate advances correctly without provider actions, but a full sweep can require roughly 67 invocations. This is a support/backlog-age concern under large unusual estates. Monitor oldest required refund, retry age and escalation; do not claim every eligible refund is dispatched within one minute.
* Operational queue counts are capped samples. Refund age is the oldest creation time within an ID-ordered sample, not a guaranteed global oldest refund; scheduled timestamps after retry backoff are not original queue age. A capped queue requires separately authorized backlog investigation. Absence of an alert is not proof that every unobserved record is healthy. This limitation is already documented in the infrastructure runbook and remains a measured scaling concern rather than a reason to weaken financial leases or increase connection limits.
* The approved database budget remains one Prisma connection per process and two for the application role. More web processes, overlapping deployments, administrators and workers need a reviewed database-wide inventory. Scheduled HTTP execution ordinarily reuses the web process rather than creating a persistent third worker pool.
* No extra recurring infrastructure is mandated by the local corrections. Provider usage and actual capacity remain plan-dependent. Upgrade based on measured latency, CPU, memory, pool waits and oldest backlog, rather than registered-business count alone.
* Chromium viewport checks are not physical-device certification. Firefox, WebKit and Linux/Render remain separate acceptance requirements when their environments are available.
* The current simplified website supports logo and per-service photographs. A separate business-gallery editor is not present in the active core UI. Confirm whether service photographs satisfy the intended gallery requirement before making a broader marketing claim; this assignment does not invent a new gallery product feature.

## Financial residual risk

A provider can report successful payment after the application loses its response, after a business becomes unavailable, or when capacity cannot safely be honored. Such a customer can temporarily be charged without an appointment. Protected capacity and reconciliation reduce the window; durable idempotent refund recovery handles cases that cannot confirm safely. Provider outages, refund failure or an operator-review state can delay resolution. Local mocked success does not certify live refund permissions or delivery, and a pending refund must never be described as completed.
