-- Pin the preceding invoker trigger to the trusted application schema for consistent migration runners.
ALTER FUNCTION jf_snapshot_booking_request() SET search_path TO public;
-- Additive active-service boundary. No historical offering or financial record is rewritten.
CREATE FUNCTION jf_service_cents(v jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO public AS $$
 SELECT CASE WHEN jsonb_typeof(v)='number' AND v::text ~ '^(0|[1-9][0-9]*)$' THEN v::text::numeric BETWEEN 0 AND 9007199254740991 ELSE false END
$$;
CREATE FUNCTION jf_service_price(p jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO public AS $$
 SELECT COALESCE(CASE p->>'kind'
 WHEN 'FIXED' THEN p-ARRAY['kind','cents']='{}'::jsonb AND jf_service_cents(p->'cents')
 WHEN 'ESTIMATED' THEN p-ARRAY['kind','minimumCents','maximumCents']='{}'::jsonb AND jf_service_cents(p->'minimumCents') AND jf_service_cents(p->'maximumCents') AND (p->>'maximumCents')::numeric > (p->>'minimumCents')::numeric
 WHEN 'QUOTE_REQUIRED' THEN p='{"kind":"QUOTE_REQUIRED"}'::jsonb ELSE false END,false)
$$;
CREATE FUNCTION jf_service_offering() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE c jsonb; k text; n numeric; previous_document jsonb; previous_resource text;
BEGIN
 -- Prisma uses INSERT ON CONFLICT UPDATE: BEFORE INSERT runs even for an existing row.
 -- Resolve only the same-tenant existing row; a fresh retired insert still fails closed.
 IF TG_OP='UPDATE' THEN previous_document=OLD.document; previous_resource=OLD."resourceId";
 ELSE SELECT document,"resourceId" INTO previous_document,previous_resource FROM "JfOffering" WHERE id=NEW.id AND "businessId"=NEW."businessId"; END IF;
 IF previous_document IS NOT NULL AND EXISTS(SELECT FROM jsonb_array_elements(previous_document->'configurations') v WHERE v->>'mode'<>'SERVICE')
    AND (SELECT jsonb_agg(v) FROM jsonb_array_elements(NEW.document->'configurations') v WHERE v->>'mode'<>'SERVICE') IS DISTINCT FROM
        (SELECT jsonb_agg(v) FROM jsonb_array_elements(previous_document->'configurations') v WHERE v->>'mode'<>'SERVICE') THEN
  RAISE EXCEPTION 'Historical retired configurations must be retained unchanged' USING ERRCODE='23514'; END IF;
 IF previous_document IS NOT NULL AND NOT (previous_document ? 'catalogVersion') AND NOT (NEW.document ? 'catalogVersion')
    AND NEW."resourceId" IS NOT DISTINCT FROM previous_resource AND ((previous_document->>'active')::boolean OR NOT (NEW.document->>'active')::boolean)
    AND (SELECT jsonb_agg(v) FROM jsonb_array_elements(NEW.document->'configurations') v WHERE v->>'mode'<>'SERVICE') IS NOT DISTINCT FROM
        (SELECT jsonb_agg(v) FROM jsonb_array_elements(previous_document->'configurations') v WHERE v->>'mode'<>'SERVICE') THEN
   IF NEW.document->'configurations'=previous_document->'configurations' THEN RETURN NEW; END IF;
   IF (SELECT count(*) FROM jsonb_array_elements(NEW.document->'configurations') v WHERE v->>'mode'='SERVICE')<>1 THEN RAISE EXCEPTION 'Duplicate service configuration' USING ERRCODE='23514'; END IF;
   SELECT v INTO c FROM jsonb_array_elements(NEW.document->'configurations') v WHERE v->>'mode'='SERVICE';
   IF c IS NULL OR NOT jf_service_price(c->'price') THEN RAISE EXCEPTION 'Invalid service price on historical offering' USING ERRCODE='23514'; END IF;
   -- Continue through the same full service validation below.
 ELSE
 IF NEW.document->'catalogVersion' IS DISTINCT FROM '2'::jsonb OR jsonb_typeof(NEW.document->'configurations') IS DISTINCT FROM 'array' OR jsonb_array_length(NEW.document->'configurations')<>1 THEN
  RAISE EXCEPTION 'New offerings require exactly one service configuration' USING ERRCODE='23514'; END IF;
 c=NEW.document->'configurations'->0;
 END IF;
 IF c->>'mode' IS DISTINCT FROM 'SERVICE' OR NOT jf_service_price(c->'price') OR NEW."resourceId" IS NULL
    OR c-ARRAY['mode','price','fulfillments','radiusMiles','durationMinutes','bufferBefore','bufferAfter','noticeMinutes']<>'{}'::jsonb
    OR jsonb_typeof(c->'fulfillments') IS DISTINCT FROM 'array' OR jsonb_array_length(c->'fulfillments') NOT BETWEEN 1 AND 2
    OR NOT (c->'fulfillments' <@ '["MOBILE","STOREFRONT"]'::jsonb)
    OR (jsonb_array_length(c->'fulfillments')=2 AND c->'fulfillments'->0=c->'fulfillments'->1)
    OR jsonb_typeof(c->'radiusMiles') IS DISTINCT FROM 'number' THEN
  RAISE EXCEPTION 'Invalid service configuration or pricing' USING ERRCODE='23514'; END IF;
 n=(c->>'radiusMiles')::numeric;
 IF n<0 OR n>500 OR (c->'fulfillments' ? 'MOBILE' AND n<=0) THEN RAISE EXCEPTION 'Invalid mobile service radius' USING ERRCODE='23514'; END IF;
 FOREACH k IN ARRAY ARRAY['durationMinutes','bufferBefore','bufferAfter','noticeMinutes'] LOOP
  IF NOT jf_service_cents(c->k) THEN RAISE EXCEPTION 'Invalid service scheduling value' USING ERRCODE='23514'; END IF;
  n=(c->>k)::numeric;
  IF (k='durationMinutes' AND n NOT BETWEEN 15 AND 1440) OR (k IN ('bufferBefore','bufferAfter') AND n>1440) OR (k='noticeMinutes' AND n>43200) THEN RAISE EXCEPTION 'Invalid service scheduling bounds' USING ERRCODE='23514'; END IF;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER jf_service_catalog_write BEFORE INSERT OR UPDATE ON "JfOffering" FOR EACH ROW EXECUTE FUNCTION jf_service_offering();
ALTER TABLE "JfCheckoutSnapshot" ADD CONSTRAINT "JfSnapshot_service_price_check" CHECK ((NOT (document ? 'servicePrice') OR
 (document->>'mode'='SERVICE' AND document->>'quantity'='1' AND jf_service_price(document->'servicePrice') AND document->'servicePrice'->>'kind'<>'QUOTE_REQUIRED'
 AND CASE document->'servicePrice'->>'kind'
 WHEN 'ESTIMATED' THEN "underlyingSubtotalCents" IS NULL AND document->>'unitAmountCents' IS NULL AND document->>'priceKind'='UNKNOWN' AND document->>'priceBasis' IS NULL
 WHEN 'FIXED' THEN "underlyingSubtotalCents"=(document->'servicePrice'->>'cents')::bigint AND document->>'unitAmountCents'=document->'servicePrice'->>'cents' AND document->>'priceKind'='KNOWN' AND document->>'priceBasis'='FIXED'
 ELSE false END)) IS TRUE);
CREATE FUNCTION jf_snapshot_service_price() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE o jsonb; offering_id text; expected_price jsonb;
BEGIN
 SELECT item.document,item.id INTO o,offering_id FROM "JfRequest" r JOIN "JfOffering" item ON item.id=r."offeringId" AND item."businessId"=r."businessId" WHERE r.id=NEW."requestId" AND r."businessId"=NEW."businessId";
 SELECT v->'price' INTO expected_price FROM jsonb_array_elements(o->'configurations') v WHERE v->>'mode'=NEW.document->>'mode';
 IF (o->'catalogVersion'='2'::jsonb OR expected_price->>'kind' IN ('ESTIMATED','QUOTE_REQUIRED')) AND (NEW.document->>'offeringId' IS DISTINCT FROM offering_id OR NEW.document->'servicePrice' IS DISTINCT FROM expected_price
    OR NEW."pricingPolicyVersion"<>'jobfray-booking-fee-v3-2026-11-27' OR NEW."platformFeeCents"<>300) THEN
  RAISE EXCEPTION 'Service snapshot must preserve the selected service price and booking policy' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER jf_snapshot_service_price BEFORE INSERT ON "JfCheckoutSnapshot" FOR EACH ROW EXECUTE FUNCTION jf_snapshot_service_price();
CREATE OR REPLACE FUNCTION jf_refresh_directory(bid text) RETURNS void LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE b jsonb; offers jsonb; categories text[]; locations text[]; pairs text[]; searching text;
BEGIN
 DELETE FROM "JfDirectoryBusiness" WHERE id=bid;
 SELECT document INTO b FROM "JfBusiness" WHERE id=bid AND status='PUBLISHED' AND (document->>'directory')::boolean=true;
 IF b IS NULL OR b->'published'='null'::jsonb THEN RETURN; END IF;
 SELECT jsonb_agg(jsonb_build_object('id',o.id,'name',o.document->>'name','description',o.document->>'description','configurations',c.configs,'modes',c.modes)) INTO offers FROM "JfOffering" o
 CROSS JOIN LATERAL (SELECT jsonb_agg(config) configs,jsonb_agg(config->>'mode') modes FROM jsonb_array_elements(o.document->'configurations') config WHERE config->>'mode'='SERVICE' AND b->'modes' ? (config->>'mode')) c
 WHERE o."businessId"=bid AND (o.document->>'active')::boolean AND c.configs IS NOT NULL;
 IF offers IS NULL THEN RETURN; END IF;
 SELECT array_agg(DISTINCT c->>'mode'),array_agg(DISTINCT f),array_agg(DISTINCT (c->>'mode')||':'||f) INTO categories,locations,pairs FROM jsonb_array_elements(offers) o CROSS JOIN LATERAL jsonb_array_elements(o->'configurations') c CROSS JOIN LATERAL jsonb_array_elements_text(c->'fulfillments') f;
 SELECT lower((b->>'category')||' '||string_agg((o->>'name')||' '||(o->>'description'),' ')) INTO searching FROM jsonb_array_elements(offers) o;
 INSERT INTO "JfDirectoryBusiness" (id,slug,name,category,city,latitude,longitude,modes,fulfillments,pairs,"searchText",document)
 VALUES (bid,b->>'slug',b->>'name',b->>'category',b->>'city',CASE WHEN (b->>'addressPublic')::boolean THEN (b->>'latitude')::float8 ELSE (b->'discoveryPoint'->>'latitude')::float8 END,CASE WHEN (b->>'addressPublic')::boolean THEN (b->>'longitude')::float8 ELSE (b->'discoveryPoint'->>'longitude')::float8 END,categories,locations,pairs,searching,jsonb_build_object('offerings',offers));
END $$;
-- Only the derived public directory projection is refreshed; financial history is untouched.
SELECT jf_refresh_directory(id) FROM "JfBusiness";
REVOKE ALL ON FUNCTION jf_service_cents(jsonb),jf_service_price(jsonb),jf_service_offering(),jf_snapshot_service_price() FROM PUBLIC;
DO $$ BEGIN IF EXISTS(SELECT FROM pg_roles WHERE rolname='jobfray_app') THEN
 GRANT EXECUTE ON FUNCTION jf_service_cents(jsonb),jf_service_price(jsonb),jf_service_offering(),jf_snapshot_service_price() TO jobfray_app;
END IF; END $$;
