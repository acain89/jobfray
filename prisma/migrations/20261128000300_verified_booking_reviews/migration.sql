-- Additive review integrity over existing typed operation/audit aggregates. Financial rows are never rewritten.
CREATE UNIQUE INDEX jf_one_verified_review ON "JfOperation" ((document->'payload'->>'requestId')) WHERE kind='VERIFIED_REVIEW';
CREATE INDEX jf_public_reviews ON "JfOperation" ("businessId","availableAt" DESC,id DESC) WHERE kind='VERIFIED_REVIEW' AND document->'payload'->>'visibility'='PUBLISHED';
CREATE INDEX jf_confirmed_job_history ON "JfRequest" ("businessId",(document->>'createdAt'),id) WHERE document->>'confirmedAt' IS NOT NULL;
CREATE INDEX jf_unanswered_quotes ON "JfOperation" ("businessId","availableAt",id) WHERE kind='FREE_QUOTE' AND document->'payload'->>'state'='SUBMITTED';
CREATE FUNCTION jf_review_integrity() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE p jsonb; oldp jsonb; last_action jsonb;
BEGIN
 IF TG_OP<>'INSERT' AND OLD.kind IN ('VERIFIED_REVIEW','REVIEW_REPORT') THEN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Review evidence cannot be deleted' USING ERRCODE='23514'; END IF;
  IF OLD.kind<>NEW.kind OR OLD.id<>NEW.id OR OLD."businessId" IS DISTINCT FROM NEW."businessId" THEN RAISE EXCEPTION 'Immutable review scope' USING ERRCODE='23514'; END IF;
  IF OLD.kind='REVIEW_REPORT' AND NEW.document IS DISTINCT FROM OLD.document THEN RAISE EXCEPTION 'Immutable review report' USING ERRCODE='23514'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 IF NEW.kind NOT IN ('VERIFIED_REVIEW','REVIEW_REPORT') THEN RETURN NEW; END IF;
 IF NEW."businessId" IS NULL OR NEW.state<>'DONE' THEN RAISE EXCEPTION 'Invalid review aggregate' USING ERRCODE='23514'; END IF;
 IF TG_OP='UPDATE' AND OLD.kind IS DISTINCT FROM NEW.kind THEN RAISE EXCEPTION 'Review kinds cannot be converted' USING ERRCODE='23514'; END IF;
 p=NEW.document->'payload';
 IF NEW.kind='REVIEW_REPORT' THEN
  IF NOT EXISTS(SELECT FROM "JfOperation" r WHERE r.id=p->>'reviewId' AND r."businessId"=NEW."businessId" AND r.kind='VERIFIED_REVIEW') OR p->>'reason' NOT IN ('SPAM','INAPPROPRIATE','MISLEADING','HARASSMENT','OTHER') THEN RAISE EXCEPTION 'Invalid review report scope' USING ERRCODE='23514'; END IF;
  RETURN NEW;
 END IF;
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR NOT (p ?& ARRAY['requestId','rating','text','createdAt','visibility','version','moderation']) OR p-ARRAY['requestId','rating','text','createdAt','visibility','version','moderation']<>'{}'::jsonb OR jsonb_typeof(p->'createdAt') IS DISTINCT FROM 'string' OR (p->>'createdAt')::timestamptz>now() THEN RAISE EXCEPTION 'Invalid review fields' USING ERRCODE='23514'; END IF;
 IF NEW.id IS DISTINCT FROM 'review:'||(p->>'requestId') OR jsonb_typeof(p->'rating') IS DISTINCT FROM 'number' OR (p->>'rating')!~'^[1-5]$' OR jsonb_typeof(p->'text') IS DISTINCT FROM 'string' OR length(p->>'text')>500 OR (p->>'visibility') NOT IN ('PUBLISHED','HIDDEN') OR jsonb_typeof(p->'moderation') IS DISTINCT FROM 'array' OR jsonb_typeof(p->'version') IS DISTINCT FROM 'number' OR (p->>'version')!~'^[0-9]+$' THEN RAISE EXCEPTION 'Invalid verified review document' USING ERRCODE='23514'; END IF;
 IF (p->>'version')::integer<>jsonb_array_length(p->'moderation') THEN RAISE EXCEPTION 'Invalid review version' USING ERRCODE='23514'; END IF;
 -- Upsert INSERT probes do not create evidence; the subsequent UPDATE trigger validates immutable facts and moderation audit.
 IF TG_OP='INSERT' AND EXISTS(SELECT FROM "JfOperation" WHERE id=NEW.id) THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' THEN
  IF (p->>'version')<>'0' OR p->>'visibility'<>'PUBLISHED' OR NOT EXISTS(
   SELECT FROM "JfRequest" r JOIN "JfOperation" a ON a.id='appointment:'||r.id AND a."businessId"=r."businessId" AND a.kind='APPOINTMENT'
   JOIN "JfCheckoutSnapshot" s ON s."requestId"=r.id AND s."businessId"=r."businessId"
   JOIN "JfPaymentEvent" e ON e."requestId"=r.id AND e."businessId"=r."businessId"
   WHERE r.id=p->>'requestId' AND r."businessId"=NEW."businessId" AND r.mode='SERVICE' AND r.document->>'confirmedAt' IS NOT NULL
   AND a.document->'payload'->>'state'='COMPLETED' AND (a.document->'payload'->>'end')::timestamptz<=now()
   AND e.document->>'currency'='USD' AND (e.document->>'amountCents')::bigint=s."platformFeeCents"
   AND (CASE WHEN r.document->>'settledPaymentId' IS NOT NULL THEN e."providerId"=r.document->>'settledPaymentId' ELSE (SELECT count(DISTINCT pe."providerId") FROM "JfPaymentEvent" pe WHERE pe."requestId"=r.id AND pe."businessId"=r."businessId")=1 END)
  ) THEN RAISE EXCEPTION 'Verified review requires a paid completed scoped appointment' USING ERRCODE='23514'; END IF;
 ELSE
  oldp=OLD.document->'payload';last_action=p->'moderation'->-1;
  IF (p-ARRAY['visibility','version','moderation']) IS DISTINCT FROM (oldp-ARRAY['visibility','version','moderation']) OR (p->>'version')::integer<>(oldp->>'version')::integer+1 OR (p->'moderation')-((p->>'version')::integer-1) IS DISTINCT FROM oldp->'moderation' OR last_action->>'visibility' IS DISTINCT FROM p->>'visibility' OR length(last_action->>'reason')<10 THEN RAISE EXCEPTION 'Immutable review or invalid moderation history' USING ERRCODE='23514'; END IF;
  IF NOT EXISTS(SELECT FROM "JfAudit" WHERE "businessId"=NEW."businessId" AND "requestId"=p->>'requestId' AND document->>'actor'=last_action->>'actor' AND document->>'action'='REVIEW_MODERATED:'||(p->>'version') AND document->>'at'=last_action->>'at') THEN RAISE EXCEPTION 'Review moderation requires audit evidence' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER jf_review_integrity BEFORE INSERT OR UPDATE OR DELETE ON "JfOperation" FOR EACH ROW EXECUTE FUNCTION jf_review_integrity();
REVOKE ALL ON FUNCTION jf_review_integrity() FROM PUBLIC;
DO $$ BEGIN IF EXISTS(SELECT FROM pg_roles WHERE rolname='jobfray_app') THEN GRANT EXECUTE ON FUNCTION jf_review_integrity() TO jobfray_app; END IF; END $$;
