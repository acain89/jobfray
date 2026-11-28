-- Additive operational hardening; immutable historical financial tables are unchanged.
ALTER TABLE "JfOutbox" DROP CONSTRAINT "JfOutbox_state_check";
ALTER TABLE "JfOutbox" ADD CONSTRAINT "JfOutbox_state_check" CHECK (state IN ('PENDING','SENDING','SENT','FAILED'));
CREATE INDEX jf_financial_report ON "JfOperation" ("availableAt",id) WHERE kind='FINANCIAL_STATE';
CREATE INDEX jf_financial_jobs ON "JfOperation" (state,"availableAt",id) WHERE kind IN ('FINANCIAL_EVENT','FINANCIAL_RECONCILE');
CREATE FUNCTION jf_financial_observation_integrity() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE f jsonb;
BEGIN
 IF TG_OP<>'INSERT' AND OLD.kind IN ('FINANCIAL_FACT','PAYMENT_ATTEMPT') THEN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Immutable financial observation' USING ERRCODE='23514'; END IF;
  IF NEW.document IS DISTINCT FROM OLD.document OR NEW.id<>OLD.id OR NEW.kind<>OLD.kind OR NEW."businessId" IS DISTINCT FROM OLD."businessId" THEN RAISE EXCEPTION 'Immutable financial observation' USING ERRCODE='23514'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 IF NEW.kind NOT IN ('FINANCIAL_FACT','FINANCIAL_STATE','PAYMENT_ATTEMPT') THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' AND OLD.kind<>NEW.kind THEN RAISE EXCEPTION 'Financial kind conversion forbidden' USING ERRCODE='23514'; END IF;
 IF NEW.state<>'DONE' OR NEW."businessId" IS NULL THEN RAISE EXCEPTION 'Invalid financial observation scope' USING ERRCODE='23514'; END IF;
 IF NEW.kind IN ('FINANCIAL_FACT','FINANCIAL_STATE') THEN
  f=NEW.document->'payload'->'facts';
  IF f->>'currency'<>'USD' OR NOT EXISTS(SELECT FROM "JfPaymentEvent" e WHERE e."businessId"=NEW."businessId" AND e."requestId"=f->>'requestId' AND e."providerId"=f->>'paymentId' AND e.document->>'currency'='USD' AND (e.document->>'amountCents')::integer=(f->>'amountCents')::integer) THEN RAISE EXCEPTION 'Unbound financial observation' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER jf_financial_observation_integrity BEFORE INSERT OR UPDATE OR DELETE ON "JfOperation" FOR EACH ROW EXECUTE FUNCTION jf_financial_observation_integrity();
REVOKE ALL ON FUNCTION jf_financial_observation_integrity() FROM PUBLIC;
DO $$ BEGIN IF EXISTS(SELECT FROM pg_roles WHERE rolname='jobfray_app') THEN GRANT EXECUTE ON FUNCTION jf_financial_observation_integrity() TO jobfray_app; END IF; END $$;
