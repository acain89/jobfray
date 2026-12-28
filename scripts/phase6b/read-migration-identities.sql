-- Owner-run evidence collection ONLY. No application rows, credentials, ledger or SQL are changed.
-- Use the approved TLS connection through an existing protected credential channel.
BEGIN READ ONLY;
SET LOCAL statement_timeout='10s';
SET LOCAL lock_timeout='1s';
SELECT current_setting('transaction_read_only') AS read_only, current_setting('server_version') AS postgres_version;
WITH expected(ordinal,name,checksums) AS (VALUES
(1,'20260516223821_init_jobfray_schema',ARRAY['7864abc86ff734cd886ba551364ad7d14a918fc37df9879d453e67061dcb1cc4']::text[]),
(2,'20260517040409_add_worker_interests',ARRAY['de96d6117b0cd3863d572a189bc9021d0acc903da0afa6b39ce4a0910767a4e4']::text[]),
(3,'20260517204527_stripe_setup',ARRAY['c61005119e9989314cbebe6075753225d23ca92df578dc7f8ea9e6f4035cf294']::text[]),
(4,'20261124000100_four_mode_foundation',ARRAY['af1469a17cbee1d604f5806e0e46a185cfdb5c9f98cbf48fdd1ae72bedaf25f7','4cb732e0ac0c1f6d98adc2a76693f1396bcdb197a3ac2f5773b3a37984423140']::text[]),
(5,'20261124000200_persistence_hardening',ARRAY['809f557ca5a7a41a6a563ea1813181271016ed7081e923654bcbd963a9b7b867','aec5763816c05641f37d8a9dc34733ad86bf4953d959fd6aa3843f9a3906686c']::text[]),
(6,'20261124000300_provider_operations_and_discovery',ARRAY['5baec47d61fe8a8370da4a427ea7097de6e7a8bf850483653017764613bb9d36','280cdec547f14a2c02fda7aa51595090c342cd6315f8b8f8cace8cc34bc574be']::text[]),
(7,'20261124000400_browser_request_capabilities',ARRAY['d654fcaca6f9a240bc12adf49749fb9e8169e22bf4918b868f73d85a7d716c80','0d1db7ad0beaa3573a2c60b9a8d57ba35cb43a1c694213c5b654a5ad235a1912']::text[]),
(8,'20261127000100_flat_booking_fee_v3',ARRAY['594b6d99d41bc03b09cf05a24cfeff6c7223071cd0054202041c1a9c62ad2b70']::text[]),
(9,'20261127000200_service_catalog_v2',ARRAY['a5a1697a94d752f6aa6c579dd2472914e26a70c901ffab0ef1e844226d51b2d1','910072e987e61969698d65d867f5773936c9b6295817e1647e33f9ede1030dea']::text[]),
(10,'20261127000300_worker_onboarding_v2',ARRAY['3b7def9a2d37819c37b03b6b9f18ed255806c2b458e43f04b406df3e2e033ab5','f889fa5241263acb796d2522bc987430894b24c0c082203593052a7cb96260a5']::text[]),
(11,'20261128000100_free_quote_conversion',ARRAY['2a8da30b6f5816106b01adcb06fd8455201f69d23e1f1fb6e572fca662145896']::text[]),
(12,'20261128000200_appointment_lifecycle',ARRAY['0d9a67e72f2c06544a6fed590a58022a8c633de94dcd36c9300813e04ef93c34']::text[]),
(13,'20261128000300_verified_booking_reviews',ARRAY['33100c96e4136e4fd20c0c1d86b1c1c1b70f0138540a3426da5d38697688cc60']::text[]),
(14,'20261128000400_financial_operational_hardening',ARRAY['9b65de8891e876991a93aacf38806fda9859befce8535bcf1af373c17a0c6464']::text[]),
(15,'20261128000500_public_geography_v2',ARRAY['5d34ba49d4df633d1e348a18ee95d8f11d9026de3edd10327409f8515db2f3fa']::text[]))
SELECT coalesce(e.name,m.migration_name) AS migration_name,m.checksum,m.finished_at,m.rolled_back_at,m.applied_steps_count,
CASE WHEN count(m.id) OVER(PARTITION BY m.migration_name)>1 THEN 'DUPLICATE_MIGRATION' WHEN e.name IS NULL THEN 'UNEXPECTED_MIGRATION' WHEN m.id IS NULL THEN 'MISSING_MIGRATION'
WHEN NOT(m.checksum=ANY(e.checksums)) THEN 'UNRECOGNIZED_CHECKSUM'
WHEN m.finished_at IS NULL OR m.rolled_back_at IS NOT NULL OR m.applied_steps_count<>1 THEN 'INCOMPLETE_OR_ROLLED_BACK'
ELSE 'EXACT_REVIEWED_IDENTITY' END AS verification
FROM expected e FULL OUTER JOIN "_prisma_migrations" m ON m.migration_name=e.name
ORDER BY coalesce(e.ordinal,2147483647),m.started_at,m.id;
COMMIT;
