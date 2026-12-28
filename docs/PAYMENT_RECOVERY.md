# Booking payment recovery

The customer booking window remains **15 minutes**. The $3 fee, consent record,
quote response, booking identity, receipt capability and pricing snapshot are
retained. Service payments remain outside JobFray. There is no worker approval
or additional customer review step.

## Durable creation and resolution

`checkout-create:<requestId>` is the durable saga, using the existing generic
operation document. Version 2 records contain the original Stripe account and
environment, API version, exact non-secret form parameters, idempotency key,
policy acceptance ID, preparation time and absolute protection deadline.
The original provider request must never be regenerated using newer deployment
configuration. There is no secret, card number, customer contact or Checkout URL
in this operation's frozen provider parameters.

Processing uses a three-minute fenced lease. A new process can reclaim an
expired lease, including historical RUNNING operations with no lease. A prepared
operation that never acquired its first processing claim can expire as unpaid
without contacting Stripe. Preparation and database time count against the
customer window before any provider dispatch. Provider
I/O occurs outside tenant transactions. Concurrent claims, binding, admission
and finalization use the tenant lock. Failed attempts back off from 30 seconds
to five minutes; twenty consecutive failures or unresolved provider outcomes at
the protection deadline escalate to FAILED / REVIEW. Successful status reads
do not exhaust the failure budget. Failed work is visible in the existing
administrator issue list and worker alert counts. An administrator may queue a
bounded reconciliation retry with evidence; this does not reset request
parameters, preparation time or the safe POST window.

An interrupted creation first discovers the original session using account-
scoped, bounded, paginated Checkout reads. An incomplete scan, duplicate match,
or identity mismatch is uncertainty, never evidence of nonpayment. If no
session is found while the customer window is still open, a retry can POST
only the original parameters with the original key, less than 23 hours after
preparation. After that window no creation POST is allowed. Historical attempts
without frozen parameters are discovery-only. Absence after a complete provider
scan and the protection deadline can resolve an unbound attempt as unpaid.

## Session and capacity deadlines

Stripe permits automatic Checkout expiration only 30 minutes to 24 hours after
session creation. New sessions therefore use an immutable deadline **46 minutes
after local hold creation**. Initiation near minute 15 still leaves at least
31 minutes for Stripe, including an HTTP timeout margin. This is a provider
fallback, not an extension of the customer booking window.

At minute 15 the production financial worker explicitly expires an unpaid open
session. Capacity is released only after an authoritative expired, unpaid,
non-processing state, or when no payment was ever initiated. Expiration errors
are followed by a fresh read because payment may have won the race. A fresh
observation that the session remains open permits another closure attempt key,
so a cached Stripe 500 cannot prevent later explicit expiration. In-flight card
authentication and confirmation are unresolved even if the session is expired. A paid
session is verified and processed; a complete or processing unresolved session
continues reconciliation. Receipt links never initiate a charge by reading.

During uncertainty, the existing HELD allocation's expiration is extended to
the provider deadline plus five minutes: **51 minutes maximum for new holds**.
Historical one-hour sessions can require protection through minute 65, only
where the original allocation is still secured. All existing availability and
admission engines already honor allocation expiry, including shared capacity
across services. The immutable request's 15-minute deadline never changes.

After the fixed protection bound, allocation calculations release the expired
hold even during an outage; the financial uncertainty remains visible and
customer retries remain blocked. This tradeoff prevents a permanent capacity
lock. A later verified on-time payment may confirm only if its allocation has
not been released and a locked capacity recheck still succeeds. Otherwise it
creates the existing authorized durable refund workflow. A payment occurring
after the customer deadline is refunded. Under worker downtime or a provider
outage, an old Stripe URL may remain payable until automatic expiration; such
a charge cannot be promised an appointment and uses this refund path.

Successful card charge occurrence is taken from verified Stripe charge data,
not webhook delivery time. Event deduplication and canonical payment identity
remain in force. Released or missing allocations are never resurrected; a
confirmed appointment is never revoked by duplicate or out-of-order delivery.

## Customer states

The protected receipt distinguishes NOT_STARTED, PAYABLE, VERIFYING, UNPAID,
REVIEW, RECOVERY and CONFIRMED. A saved, consented request can continue payment
without repeating consent. Only a valid session with secured capacity is
returned. Uncertain outcomes offer status checking rather than a new payment.
Unpaid outcomes permit appointment selection; saved name, email, phone and
notes can prefill the same business/service form. Mobile addresses must be
entered and admitted again. Quote retries retain the existing quote details.
Refund pending and operator review are displayed explicitly. Polling stops
after three minutes and offers an explicit status check.

## Refund recovery

The existing refund authorization, immutable payment evidence, canonical refund
identity, leases, financial observations and stable idempotency keys remain.
Lost responses are recovered from fresh provider refund facts, including after
the 23-hour creation safety window. A recovered refund ID is read rather than
created again. A missing uncertain refund outside that window escalates instead
of issuing another POST. `pending` and `requires_action` are not completed
refunds; only authoritative success is shown as refunded. Operator intervention
is still required after bounded retries, disputes or irreconcilable evidence.

## Production operation and rollout

No schema change, migration, dependency or new environment variable is required.
Do not edit or apply historical migration SQL or alter an existing ledger.
Assignment 2 supplies the reviewed identity reconciliation; see
[migration integrity](MIGRATION_INTEGRITY.md) for acceptance requirements.

Deploy the web and worker implementation together through the normal separately
authorized release process. The financial coordinator starts Checkout recovery
before rotating through live payment/refund/reconciliation work, even when new
Checkout is disabled. Assignment 5 bounds total Checkout processing to 25 per
tick across due and legacy adoption candidates, one operation per round-robin slice.
Due work is ordered by scheduled time and deferred work becomes eligible again;
individual provider scans remain bounded to ten 100-session pages and HTTP
timeouts. The coordinator's 45-second target reserves time for historical work
and gives notifications an independent budget. See
[infrastructure operations](INFRASTRUCTURE_OPERATIONS.md) for exact limits and
cooperative-deadline caveats. Backlogs older than two
minutes produce a CHECKOUT_HEALTH operational alert. Check throughput and
deadline lag before enabling broad traffic; these are bounded workers, not a
throughput guarantee.

No live Render service was changed. Verify the existing minute scheduler calls
the authenticated financial worker, Render receives those requests, worker
timeouts allow the existing financial batch, and the verified database/provider
gates and Stripe account/API permissions are present. Enable the existing refund
processing gate for automatic refunds, monitor FAILED operations/refunds and
CHECKOUT_HEALTH, and verify webhook delivery and clock synchronization. Keep
financial recovery running independently of the new-Checkout gate. Historical
pending attempts are adopted from pending bookings without scanning confirmed
history. Keep new Checkout disabled until this adoption backlog has drained and
review any unresolved records before enabling new traffic. Do not roll back to code that releases unresolved protected holds.

Official references:
- [Checkout creation and expires_at](https://docs.stripe.com/api/checkout/sessions/create)
- [Explicit session expiration](https://docs.stripe.com/api/checkout/sessions/expire)
- [Idempotent requests and retention](https://docs.stripe.com/api/idempotent_requests)
- [Webhook retries and ordering](https://docs.stripe.com/webhooks)

Local mocked and browser acceptance do not establish production verification.
