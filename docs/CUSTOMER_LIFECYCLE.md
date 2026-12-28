# Scheduling and customer lifecycle

Assignment 3 changes are local implementation, not production verification. No database migration, new dependency, new environment variable, or new Render service is required.

## Time zones and service duration

Onboarding and business editing use `TimeZoneSelect`. The supported list includes `America/Phoenix`, labelled Arizona (no daylight saving), separately from Mountain Time (`America/Denver`, daylight saving). Existing valid IANA selections outside the short list remain selectable. Scheduling continues to use IANA rules, not fixed UTC offsets. Confirmed request, appointment, and allocation instants are not rewritten by business time-zone changes.

Service duration is the complete occupied time. The duration controls say “Include preparation and cleanup time.” Hours and minutes normalize (0:60 becomes 1:00; 0:75 becomes 1:15; 1:90 becomes 2:30); the existing 15-minute minimum remains. Preparation and cleanup controls are removed.

Historical definitions with buffers remain readable by the existing scheduling engine. On an explicit edit/save or onboarding preparation, the old duration plus both buffers becomes the single duration, and the new definition has zero separate buffers. Onboarding archives the original draft in its existing legacy archive. This preserves occupied minutes, not the old prospective start-offset placement after an intentional edit. It does not rewrite existing bookings, allocations, frozen checkout snapshots, or confirmed instants. A combined duration exceeding the existing 24-hour limit requires correction rather than truncation. No production data migration is performed.

The authoritative service booking horizon is `SERVICE_BOOKING_DAYS = 14`. Calendar construction, service validation, quote conversion, previews, and rejection copy derive their horizon from it. Historical non-service scheduling keeps its existing rules.

## Customer cancellation

The server permits an otherwise eligible customer cancellation only while server time is strictly earlier than the appointment's stored start instant. It checks again inside the transaction immediately before making the decision. Exactly at start is too late. A previous successful customer cancellation remains an idempotent success. Worker cancellation, no-show reporting, refund eligibility, and historical records retain their existing paths.

Confirmation responses include server time and cancellation eligibility. The interface anchors its countdown to that server time, hides the action at start, and refreshes after a server deadline rejection. The server remains authoritative when the browser clock is wrong or a page is left open.

## Terminal quote emails

An outstanding quote's decline or account-closure transition enqueues one terminal notification in the same tenant transaction. Its durable key is `free-quote-terminal:<quoteId>`, shared across both reasons. Already resolved/expired quotes, internal archive/complete actions, and confirmed booking conversions do not generate another terminal email. Account closure uses the appointment cancellation path for confirmed conversions. Unsent obsolete quote-response notifications are suppressed. Delivery uses the existing notification worker, retries, monitoring, provider idempotency, and retention safeguards. It does not guarantee exactly-once delivery by an external mail provider in circumstances beyond that provider's idempotency guarantees.

Decline subject: **Update on your quote request**

> [Business Name] was unable to provide a quote for [Service Name].
>
> You can find another local worker on JobFray.

Account-closure subject: **Your quote request is no longer available**

> [Business Name] is no longer available on JobFray.
> Your quote request for [Service Name] has been closed.

Both include the customer search link `/find`, never a revoked quote-session link, private worker contact information, or an internal closure reason.

## Service photographs

Published sites and authenticated previews share the same eligibility filter. Only attached, tenant-owned BUSINESS images with accepted WebP content and retained storage/bytes are included. Expired records and assets fenced for deletion are excluded. Customer quote/request attachments, unattached uploads, other tenants' images, and unavailable media are excluded. Existing media authorization also applies when fetching the image.

Existing limits (eight service photographs) and upload validation/re-encoding remain unchanged. This does not add logo-specific OCR to ordinary service photos. Thumbnails form a compact horizontal row; keyboard-accessible buttons open a contained image in the existing accessible dialog. No image produces no empty photo region. Images are lazily loaded through the authorized media endpoint; larger images load when opened. Assignment 2 reference checks protect attached media from ordinary cleanup.

## Deleting incomplete accounts

Account deletion discovers the authenticated account's business, if any; a business identifier is optional and an incorrect identifier is still rejected. Account settings are reachable during onboarding. An unfinished unverified registration has a password-authenticated deletion action on the sign-in/register form, without receiving a normal worker session or creating a business.

Onboarding, profile creation, and deletion share the account lock and revalidate the live account. Deletion revokes sessions and tokens and preserves the existing business closure, subdomain retirement, payment protection, refund recovery, financial evidence, and media-retention workflow.

A durable completion operation supports retrying a lost deletion response with the original session or registration-browser proof. It cannot authorize a new deletion. For an unverified account which has never owned a business, the deleted account is assigned a unique invalid email and its previous email is retained as optional `retiredEmail` in its existing JSON record. This prevents an unverified registration from permanently reserving someone else's address. A fresh registration must verify the address and receives a new account ID. Old sessions/tokens cannot access it; old deletion completion proofs cannot delete it. Verified-account deletion retains its existing email-reuse policy. No Prisma DDL is required.

## Calendar budgets and recovery

Previous full-calendar policy: 14 units per request against 120 units/IP/minute, allowing eight full requests; open calendars refreshed every 30 seconds, on focus, and on visibility changes.

Current production budgets:

| Category | Signed browser budget/minute | Aggregate IP budget/minute |
| --- | --- | --- |
| Full calendar expansion | 84 units / 6 expansions | 840 units / 60 expansions |
| Individual slots | 60 requests | 600 requests |
| All full-calendar incoming requests, including reuse | — | 300 requests |

One expansion still costs 14. Server counters use the existing database rate-limit implementation across processes. Browser identity uses the signed existing anonymous-browser cookie. Missing/invalid cookies fall back conservatively to an IP-scoped identity, rather than minting unlimited budgets. Browser identity is established before calendar reads. Aggregate IP protection remains necessary because cookies can be replaced.

One active calendar normally performs at most one refresh/minute. Five or ten ordinary customers sharing an IP fit the aggregate budget. Multiple tabs with the same browser share its budget, so unusually many distinct simultaneous calendars may still be limited. No cross-tab persistent cache or private calendar sharing is introduced.

Client public reuse is memory-only, bounded to 32 entries, with 60-second freshness and at most eight pending requests. Identical subscribers share a request; the last departing subscriber aborts it. Hidden pages do not refresh; focus/visibility events coalesce until stale. Date selection reuses the loaded calendar. Service, fulfillment, business configuration, and time-zone changes alter request keys. Private quote/preview reads do not share client results across authorization transitions. Calendar and session-bootstrap requests have 15-second timeouts; a later read can recover. Rate-limit errors have a clear one-minute message and `Retry-After: 60`; no booking mutation is automatically retried.

Server reuse is browser/authorization/parameter-scoped, at most 128 entries, with 15-second public freshness. Authorization is rechecked before every reuse; private results are discarded after their in-flight operation. Expansion concurrency is bounded to four per repository instance with at most 32 queued and a five-second queue timeout. Database-backed budgets provide cross-instance aggregate protection; the expansion semaphore is per process. No database transaction is held across a queued expansion. Final booking and payment confirmation continue to validate authoritative capacity; a cached calendar cannot reserve or authorize a slot.

## Production rollout and remaining verification

The changed cancellation deadline is a new policy release dated 2026-12-27. Historical policy pages and consent identities remain readable. Current terms are v5; cancellation/refund policy v3; consent v4; privacy remains v4 dated 2026-12-21. Existing accepted policies and immutable payment-operation payloads are not rewritten.

Coordinate deployment: temporarily pause new checkout acceptance using the existing release controls while all web, webhook, and financial readers are upgraded to recognize the new consent identity; then reopen new checkouts. Keep the Assignment 1 financial recovery worker running. A rollback must retain readers for the new policy identity already written; do not roll back to a reader which rejects it. This document authorizes no live configuration change. Obtain the usual owner/legal review of published policy wording before production release.

Use existing notification workers; no additional recurring service is needed. No destructive-retention activation is needed or performed. Verify real mail rendering/delivery, production database lock/rate-counter performance, configured IANA/runtime support, Cloudinary-backed image delivery, and the actual coordinated rollout separately. Local mock/native-fixture and Chromium checks do not establish production behavior.
