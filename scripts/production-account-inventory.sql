-- Inventory only. Run with an authorized read-only role and save output privately.
-- This file performs no deletion and does not identify Bob's Burgers by assumption.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '30s';
SELECT current_database() AS database_name, current_user AS role_name, current_schema() AS schema_name;
SELECT b.id AS business_id, b."ownerId" AS account_id, b.slug, b.document->>'name' AS business_name
FROM "JfBusiness" b
WHERE lower(b.document->>'name') LIKE '%bob%burger%';
SELECT a.id AS account_id, a.email, a.document->>'verifiedAt' AS verified_at,
 b.id AS business_id, b.slug, b.status, b.document->>'name' AS business_name,
 (SELECT count(*) FROM "JfSession" s WHERE s."accountId"=a.id) AS sessions,
 (SELECT count(*) FROM "JfToken" t WHERE t.document->>'subject'=a.id) AS account_tokens,
 (SELECT count(*) FROM "JfPushDevice" p WHERE p."accountId"=a.id) AS push_devices,
 (SELECT count(*) FROM "JfOffering" o WHERE o."businessId"=b.id) AS services,
 (SELECT count(*) FROM "JfResource" r WHERE r."businessId"=b.id) AS resources,
 (SELECT count(*) FROM "JfRequest" r WHERE r."businessId"=b.id) AS requests,
 (SELECT count(*) FROM "JfRequest" r WHERE r.document->'contact'->>'email'=a.email) AS customer_request_references,
 (SELECT count(*) FROM "JfCheckoutSnapshot" s WHERE s."businessId"=b.id) AS immutable_snapshots,
 (SELECT count(*) FROM "JfPaymentEvent" e WHERE e."businessId"=b.id) AS immutable_payment_events,
 (SELECT count(*) FROM "JfRefund" r WHERE r."businessId"=b.id) AS protected_refunds,
 (SELECT count(*) FROM "JfAudit" d WHERE d."businessId"=b.id) AS immutable_audits,
 (SELECT count(*) FROM "JfAllocation" x WHERE x."businessId"=b.id) AS allocations,
 (SELECT count(*) FROM "JfAppointmentSlot" x WHERE x."businessId"=b.id) AS appointment_slots,
 (SELECT count(*) FROM "JfMedia" m WHERE m."businessId"=b.id) AS media_assets,
 (SELECT count(*) FROM "JfOutbox" o WHERE o."businessId"=b.id OR o.document->>'destination'=a.email) AS notification_records,
 (SELECT count(*) FROM "JfOperation" o WHERE o."businessId"=b.id) AS operation_records
FROM "JfAccount" a LEFT JOIN "JfBusiness" b ON b."ownerId"=a.id
ORDER BY a.id;
-- Inspect all FK/retention dependencies, including legacy identities, before proposing eligibility.
SELECT c.conrelid::regclass AS child_table, c.confrelid::regclass AS parent_table,
 c.conname, pg_get_constraintdef(c.oid) AS definition
FROM pg_constraint c WHERE c.contype='f' AND c.connamespace=current_schema()::regnamespace ORDER BY 1,2,3;
SELECT tablename FROM pg_tables WHERE schemaname=current_schema() ORDER BY tablename;
ROLLBACK;
