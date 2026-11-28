-- Additive JSON aggregate constraints. Existing business documents remain compatible.
CREATE FUNCTION jf_worker_declaration(d jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path TO public AS $$
BEGIN
 IF jsonb_typeof(d) IS DISTINCT FROM 'object' OR d-ARRAY['answer','confirmedAt']<>'{}'::jsonb OR d->>'answer' NOT IN ('YES','NO','NOT_APPLICABLE') OR d->>'answer' IS NULL
    OR jsonb_typeof(d->'confirmedAt') IS DISTINCT FROM 'string' OR d->>'confirmedAt' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$' THEN RETURN false; END IF;
 RETURN isfinite((d->>'confirmedAt')::timestamptz);
EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN RETURN false;
END $$;
ALTER TABLE "JfBusiness" ADD CONSTRAINT "JfBusiness_worker_profile_check" CHECK ((
 (NOT (document ? 'workerOnboardingVersion') OR (document->'workerOnboardingVersion'='2'::jsonb AND document->'addressPublic'='false'::jsonb))
 AND (NOT (document ? 'workerName') OR (jsonb_typeof(document->'workerName')='string' AND length(btrim(document->>'workerName')) BETWEEN 1 AND 120))
 AND (NOT (document ? 'declarations') OR ((document->'declarations')-ARRAY['licensed','insured']='{}'::jsonb AND jf_worker_declaration(document->'declarations'->'licensed') AND jf_worker_declaration(document->'declarations'->'insured')))
 AND (document->'workerOnboardingVersion' IS DISTINCT FROM '2'::jsonb OR status<>'PUBLISHED' OR (document ? 'workerName' AND document ? 'declarations'))
) IS TRUE);
CREATE FUNCTION jf_worker_profile_version() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
BEGIN
 IF OLD.document->'workerOnboardingVersion'='2'::jsonb AND NEW.document->'workerOnboardingVersion' IS DISTINCT FROM '2'::jsonb THEN RAISE EXCEPTION 'Worker onboarding version cannot be removed or downgraded' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER jf_worker_profile_version BEFORE UPDATE ON "JfBusiness" FOR EACH ROW EXECUTE FUNCTION jf_worker_profile_version();
REVOKE ALL ON FUNCTION jf_worker_declaration(jsonb),jf_worker_profile_version() FROM PUBLIC;
DO $$ BEGIN IF EXISTS(SELECT FROM pg_roles WHERE rolname='jobfray_app') THEN GRANT EXECUTE ON FUNCTION jf_worker_declaration(jsonb),jf_worker_profile_version() TO jobfray_app; END IF; END $$;

-- Canonicalize only line endings of the v2 invoker functions for Prisma/psql runner parity.
-- CREATE OR REPLACE preserves identities, dependencies and grants; no financial logic changes.
DO $$ DECLARE f record; BEGIN
 FOR f IN SELECT oid FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('jf_service_cents','jf_service_price','jf_service_offering','jf_snapshot_service_price','jf_refresh_directory','jf_worker_declaration','jf_worker_profile_version') LOOP
  EXECUTE replace(pg_get_functiondef(f.oid),chr(13),'');
 END LOOP;
END $$;
