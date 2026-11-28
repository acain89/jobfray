-- Public geography v2. Preserve all fourteen historical migrations and all source/history rows.
-- Only derived directory rows are rebuilt; unconfirmed legacy geography is excluded.
CREATE FUNCTION jf_public_geography_valid(b jsonb, offerings jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE g jsonb := b->'publicGeography'; c jsonb; o jsonb; r float8; m float8;
BEGIN
 IF g IS NULL THEN RETURN true; END IF;
 IF (g->>'version'='2' AND jsonb_typeof(g->'coverage')='object' AND (g->>'zip') ~ '^[0-9]{5}$'
 AND length(g->>'revision') BETWEEN 1 AND 100 AND length(g->>'label') BETWEEN 1 AND 120
 AND (g->>'confirmedAt') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T' AND (g->>'confirmedAt')::timestamptz IS NOT NULL
 AND jsonb_typeof(g->'anchor'->'latitude')='number' AND jsonb_typeof(g->'anchor'->'longitude')='number'
 AND (g->'anchor'->>'latitude')::float8 BETWEEN -90 AND 90 AND (g->'anchor'->>'longitude')::float8 BETWEEN -180 AND 180) IS NOT TRUE THEN RETURN false; END IF;
 FOR o IN SELECT value FROM jsonb_array_elements(offerings) LOOP
  IF (o->>'active')::boolean THEN
   FOR c IN SELECT value FROM jsonb_array_elements(o->'configurations') LOOP
    IF c->>'mode'='SERVICE' AND c->'fulfillments' ? 'MOBILE' AND g->'coverage' ? (o->>'id') THEN
     r := (g->'coverage'->>(o->>'id'))::float8; m := (c->>'radiusMiles')::float8;
     IF r NOT BETWEEN 0.01 AND 500 OR m<r+0.01+1 OR public.jf_miles((b->>'latitude')::float8,(b->>'longitude')::float8,(g->'anchor'->>'latitude')::float8,(g->'anchor'->>'longitude')::float8)+r+0.01>m THEN RETURN false; END IF;
    END IF;
   END LOOP;
  END IF;
 END LOOP;
 RETURN true;
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;
CREATE FUNCTION jf_geography_business() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE offers jsonb;
BEGIN
 SELECT COALESCE(jsonb_agg(document),'[]'::jsonb) INTO offers FROM "JfOffering" WHERE "businessId"=NEW.id;
 IF NOT jf_public_geography_valid(NEW.document,offers) THEN RAISE EXCEPTION 'Invalid certified public coverage' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER jf_geography_business BEFORE INSERT OR UPDATE ON "JfBusiness" FOR EACH ROW EXECUTE FUNCTION jf_geography_business();
CREATE FUNCTION jf_geography_offering() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE b jsonb;
BEGIN
 SELECT document INTO b FROM "JfBusiness" WHERE id=NEW."businessId";
 IF NOT jf_public_geography_valid(b,jsonb_build_array(NEW.document)) THEN RAISE EXCEPTION 'Invalid certified service coverage' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER jf_geography_offering BEFORE INSERT OR UPDATE ON "JfOffering" FOR EACH ROW EXECUTE FUNCTION jf_geography_offering();
CREATE OR REPLACE FUNCTION jf_refresh_directory(bid text) RETURNS void LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE b jsonb; offers jsonb; categories text[]; locations text[]; pairs text[]; searching text;
BEGIN
 DELETE FROM "JfDirectoryBusiness" WHERE id=bid;
 SELECT document INTO b FROM "JfBusiness" WHERE id=bid AND status='PUBLISHED' AND (document->>'directory')::boolean=true;
 IF b IS NULL OR b->'published'='null'::jsonb OR b->'publicGeography'->>'version' IS DISTINCT FROM '2' THEN RETURN; END IF;
 SELECT jsonb_agg(jsonb_build_object('id',o.id,'name',o.document->>'name','description',o.document->>'description','configurations',c.configs,'modes',c.modes)) INTO offers FROM "JfOffering" o
 CROSS JOIN LATERAL (SELECT jsonb_agg((config-'radiusMiles')||jsonb_build_object('publicCoverageRadiusMiles',b->'publicGeography'->'coverage'->o.id)) configs,jsonb_agg(config->>'mode') modes FROM jsonb_array_elements(o.document->'configurations') config WHERE config->>'mode'='SERVICE' AND b->'modes' ? (config->>'mode')) c
 WHERE o."businessId"=bid AND (o.document->>'active')::boolean AND c.configs IS NOT NULL;
 IF offers IS NULL THEN RETURN; END IF;
 SELECT array_agg(DISTINCT c->>'mode'),array_agg(DISTINCT f),array_agg(DISTINCT (c->>'mode')||':'||f) INTO categories,locations,pairs FROM jsonb_array_elements(offers) o CROSS JOIN LATERAL jsonb_array_elements(o->'configurations') c CROSS JOIN LATERAL jsonb_array_elements_text(c->'fulfillments') f;
 SELECT lower((b->>'category')||' '||string_agg((o->>'name')||' '||(o->>'description'),' ')) INTO searching FROM jsonb_array_elements(offers) o;
 INSERT INTO "JfDirectoryBusiness" (id,slug,name,category,city,latitude,longitude,modes,fulfillments,pairs,"searchText",document)
 VALUES (bid,b->>'slug',b->>'name',b->>'category',b->'publicGeography'->>'label',(b->'publicGeography'->'anchor'->>'latitude')::float8,(b->'publicGeography'->'anchor'->>'longitude')::float8,categories,locations,pairs,searching,jsonb_build_object('offerings',offers,'geographyVersion',2));
END $$;
-- Only the derived public directory projection is refreshed; financial history is untouched.
SELECT jf_refresh_directory(id) FROM "JfBusiness";
REVOKE ALL ON FUNCTION jf_public_geography_valid(jsonb,jsonb),jf_geography_business(),jf_geography_offering() FROM PUBLIC;
DO $$ BEGIN IF EXISTS(SELECT FROM pg_roles WHERE rolname='jobfray_app') THEN
 GRANT EXECUTE ON FUNCTION jf_public_geography_valid(jsonb,jsonb),jf_geography_business(),jf_geography_offering() TO jobfray_app;
END IF; END $$;
