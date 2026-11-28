-- Additive free-quote conversion boundary. Historical policies and records are untouched.
CREATE FUNCTION jf_quote_response(v jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path TO public AS $$
BEGIN
 IF jsonb_typeof(v) IS DISTINCT FROM 'object' OR v-ARRAY['price','included','reasons']<>'{}'::jsonb OR NOT jf_service_price(v->'price') OR v->'price'->>'kind' NOT IN ('FIXED','ESTIMATED') OR v->>'included' NOT IN ('LABOR_MATERIALS','LABOR_ONLY') OR jsonb_typeof(v->'reasons') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
 IF (v->'price'->>'kind'='FIXED' AND jsonb_array_length(v->'reasons')<>0) OR (v->'price'->>'kind'='ESTIMATED' AND jsonb_array_length(v->'reasons') NOT BETWEEN 1 AND 5) THEN RETURN false; END IF;
 RETURN NOT EXISTS(SELECT FROM jsonb_array_elements_text(v->'reasons') r WHERE r NOT IN ('MATERIALS','SCOPE','ACCESS','CONDITION','EQUIPMENT')) AND (SELECT count(*)=count(DISTINCT r) FROM jsonb_array_elements_text(v->'reasons') r);
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;
CREATE FUNCTION jf_free_quote_write() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE q jsonb; oldq jsonb;
BEGIN
 IF TG_OP='UPDATE' AND OLD.kind='FREE_QUOTE' AND NEW.kind<>'FREE_QUOTE' THEN RAISE EXCEPTION 'Free quote kind is immutable' USING ERRCODE='23514'; END IF;
 IF NEW.kind<>'FREE_QUOTE' THEN RETURN NEW; END IF;
 q=NEW.document->'payload';
 IF (NEW.state='DONE' AND q->>'id'=NEW.id AND q->>'businessId'=NEW."businessId" AND q->>'state' IN ('SUBMITTED','RESPONDED','DECLINED','EXPIRED','CONVERTED') AND q->>'version' ~ '^[1-9][0-9]*$' AND (q->'response'='null'::jsonb OR jf_quote_response(q->'response'))) IS NOT TRUE THEN RAISE EXCEPTION 'Invalid free quote' USING ERRCODE='23514'; END IF;
 IF NOT EXISTS(SELECT FROM "JfOffering" WHERE id=q->>'offeringId' AND "businessId"=NEW."businessId") THEN RAISE EXCEPTION 'Quote offering scope mismatch' USING ERRCODE='23514'; END IF;
 IF TG_OP='UPDATE' THEN
  oldq=OLD.document->'payload';
  IF q-ARRAY['state','version','response','respondedAt','expiresAt','pendingBookingId','convertedBookingId'] IS DISTINCT FROM oldq-ARRAY['state','version','response','respondedAt','expiresAt','pendingBookingId','convertedBookingId'] OR oldq->'response'<>'null'::jsonb AND q->'response' IS DISTINCT FROM oldq->'response' THEN RAISE EXCEPTION 'Quote identity and issued terms are immutable' USING ERRCODE='23514'; END IF;
  IF oldq->>'state' IN ('CONVERTED','DECLINED','EXPIRED') AND q IS DISTINCT FROM oldq THEN RAISE EXCEPTION 'Terminal quote is immutable' USING ERRCODE='23514'; END IF;
  IF (oldq->>'state'='SUBMITTED' AND q->>'state' NOT IN ('SUBMITTED','RESPONDED','DECLINED','EXPIRED')) OR (oldq->>'state'='RESPONDED' AND q->>'state' NOT IN ('RESPONDED','CONVERTED','DECLINED','EXPIRED')) THEN RAISE EXCEPTION 'Invalid quote transition' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER jf_free_quote_write BEFORE INSERT OR UPDATE ON "JfOperation" FOR EACH ROW EXECUTE FUNCTION jf_free_quote_write();
CREATE FUNCTION jf_quote_converted() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE q jsonb;
BEGIN
 q=NEW.document->'payload';
 IF NEW.kind='FREE_QUOTE' AND q->>'state'='CONVERTED' AND NOT EXISTS(SELECT FROM "JfRequest" r WHERE r.id=q->>'convertedBookingId' AND r."businessId"=NEW."businessId" AND r.document->>'quoteId'=NEW.id AND r.document->>'confirmedAt' IS NOT NULL AND r.status IN ('CONFIRMED','RELEASED')) THEN RAISE EXCEPTION 'Quote conversion requires a confirmed scoped booking' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE CONSTRAINT TRIGGER jf_quote_converted AFTER INSERT OR UPDATE ON "JfOperation" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION jf_quote_converted();
CREATE OR REPLACE FUNCTION jf_snapshot_service_price() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE o jsonb; offering_id text; expected_price jsonb; a jsonb; q jsonb; r jsonb; c jsonb; k text;
BEGIN

 IF NEW.document ? 'acceptedQuote' THEN
  a=NEW.document->'acceptedQuote';
  SELECT document INTO r FROM "JfRequest" WHERE id=NEW."requestId" AND "businessId"=NEW."businessId";
  SELECT document->'payload' INTO q FROM "JfOperation" WHERE id=a->>'quoteId' AND kind='FREE_QUOTE' AND "businessId"=NEW."businessId";
  IF (jsonb_typeof(a)='object' AND a-ARRAY['quoteId','version','serviceId','serviceName','response','fulfillment','durationMinutes','bufferBefore','bufferAfter','noticeMinutes','radiusMiles','start','end']='{}'::jsonb AND jf_quote_response(a->'response') AND NEW.document->>'mode'='SERVICE' AND NEW."pricingPolicyVersion"='jobfray-booking-fee-v3-2026-11-27' AND NEW."platformFeeCents"=300 AND q->>'state'='RESPONDED' AND q->>'pendingBookingId'=NEW."requestId" AND q->>'id'=r->>'quoteId' AND a->'version'=q->'version' AND a->'response'=q->'response' AND a->>'serviceId'=q->>'offeringId' AND a->>'serviceName'=q->>'serviceName' AND NEW.document->'servicePrice'=q->'response'->'price' AND a->>'serviceId'=r->>'offeringId' AND a->>'fulfillment'=r->>'fulfillment' AND a->>'start'=r->>'start' AND a->>'end'=r->>'end') IS NOT TRUE THEN RAISE EXCEPTION 'Accepted quote snapshot mismatch' USING ERRCODE='23514'; END IF;
  SELECT v INTO c FROM "JfOffering" o,jsonb_array_elements(o.document->'configurations') v WHERE o.id=r->>'offeringId' AND o."businessId"=NEW."businessId" AND v->>'mode'='SERVICE';
  FOREACH k IN ARRAY ARRAY['durationMinutes','bufferBefore','bufferAfter','noticeMinutes','radiusMiles'] LOOP
   IF a->k IS DISTINCT FROM c->k THEN RAISE EXCEPTION 'Accepted quote scheduling mismatch' USING ERRCODE='23514'; END IF;
  END LOOP;
  RETURN NEW;
 END IF;
 SELECT item.document,item.id INTO o,offering_id FROM "JfRequest" r JOIN "JfOffering" item ON item.id=r."offeringId" AND item."businessId"=r."businessId" WHERE r.id=NEW."requestId" AND r."businessId"=NEW."businessId";
 SELECT v->'price' INTO expected_price FROM jsonb_array_elements(o->'configurations') v WHERE v->>'mode'=NEW.document->>'mode';
 IF (o->'catalogVersion'='2'::jsonb OR expected_price->>'kind' IN ('ESTIMATED','QUOTE_REQUIRED')) AND (NEW.document->>'offeringId' IS DISTINCT FROM offering_id OR NEW.document->'servicePrice' IS DISTINCT FROM expected_price
    OR NEW."pricingPolicyVersion"<>'jobfray-booking-fee-v3-2026-11-27' OR NEW."platformFeeCents"<>300) THEN
  RAISE EXCEPTION 'Service snapshot must preserve the selected service price and booking policy' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION jf_quote_response(jsonb),jf_free_quote_write(),jf_quote_converted() FROM PUBLIC;
DO $$ BEGIN IF EXISTS(SELECT FROM pg_roles WHERE rolname='jobfray_app') THEN GRANT EXECUTE ON FUNCTION jf_quote_response(jsonb),jf_free_quote_write(),jf_quote_converted() TO jobfray_app; END IF; END $$;
