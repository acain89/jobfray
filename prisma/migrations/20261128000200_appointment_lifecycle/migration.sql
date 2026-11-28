-- Additive replacement capacity. Original allocations, requests and financial snapshots stay immutable.
CREATE TABLE "JfAppointmentSlot" (
 "id" text PRIMARY KEY,"businessId" text NOT NULL,"requestId" text NOT NULL,"resourceId" text NOT NULL,
 "units" integer NOT NULL,"start" timestamptz(3) NOT NULL,"end" timestamptz(3) NOT NULL,"status" text NOT NULL,"expiresAt" timestamptz(3),"document" jsonb NOT NULL,
 CONSTRAINT "JfAppointmentSlot_businessId_requestId_fkey" FOREIGN KEY("businessId","requestId") REFERENCES "JfRequest"("businessId",id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "JfAppointmentSlot_businessId_resourceId_fkey" FOREIGN KEY("businessId","resourceId") REFERENCES "JfResource"("businessId",id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CHECK("start"<"end" AND units=1 AND "expiresAt" IS NULL AND status IN ('CONFIRMED','RELEASED')),
 CHECK((document->>'id'=id AND document->>'businessId'="businessId") IS TRUE)
);
CREATE INDEX "JfAppointmentSlot_businessId_resourceId_start_end_status_idx" ON "JfAppointmentSlot"("businessId","resourceId","start","end",status);
CREATE UNIQUE INDEX jf_one_replacement_slot ON "JfAppointmentSlot"("businessId","requestId") WHERE status='CONFIRMED';
CREATE TRIGGER jf_replacement_projection BEFORE INSERT OR UPDATE ON "JfAppointmentSlot" FOR EACH ROW EXECUTE FUNCTION jf_validate_projection('businessId','requestId','resourceId','units','status');
CREATE TRIGGER jf_replacement_times BEFORE INSERT OR UPDATE ON "JfAppointmentSlot" FOR EACH ROW EXECUTE FUNCTION jf_validate_time_projection('start','end','expiresAt');
CREATE TRIGGER jf_replacement_facts BEFORE UPDATE ON "JfAppointmentSlot" FOR EACH ROW EXECUTE FUNCTION jf_preserve_allocation_facts();
CREATE FUNCTION jf_appointment_history() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE p jsonb; previous jsonb; r jsonb; action text;
BEGIN
 IF TG_OP='DELETE' THEN IF OLD.kind='APPOINTMENT' THEN RAISE EXCEPTION 'Appointment history cannot be deleted' USING ERRCODE='23514'; END IF;RETURN OLD;END IF;
 IF TG_OP='UPDATE' AND OLD.kind='APPOINTMENT' AND NEW.kind<>'APPOINTMENT' THEN RAISE EXCEPTION 'Appointment kind is immutable' USING ERRCODE='23514'; END IF;
 IF NEW.kind<>'APPOINTMENT' THEN RETURN NEW;END IF;
 p=NEW.document->'payload';SELECT document INTO r FROM "JfRequest" WHERE id=p->>'requestId' AND "businessId"=NEW."businessId";
 IF (r->>'mode'='SERVICE' AND r->>'confirmedAt' IS NOT NULL AND p->>'businessId'=NEW."businessId" AND NEW.id='appointment:'||(p->>'requestId') AND p->>'originalStart'=r->>'start' AND p->>'originalEnd'=r->>'end' AND NEW.state='DONE' AND p->>'state' IN ('CONFIRMED','COMPLETED','CUSTOMER_CANCELLED','WORKER_CANCELLED','NO_SHOW_REPORTED','NO_SHOW_VERIFIED') AND jsonb_typeof(p->'history')='array' AND (p->>'version')::integer=jsonb_array_length(p->'history')) IS NOT TRUE THEN RAISE EXCEPTION 'Invalid appointment history scope' USING ERRCODE='23514';END IF;
 action=p->'history'->(-1)->>'action';
 IF ((action='RESCHEDULED' AND p->>'state'='CONFIRMED') OR (action='COMPLETED' AND p->>'state'='COMPLETED') OR (action IN ('CUSTOMER_CANCELLED','WORKER_CANCELLED','NO_SHOW_REPORTED') AND p->>'state'=action) OR (action='NO_SHOW_APPROVED' AND p->>'state'='NO_SHOW_VERIFIED' AND p->'claim'->>'status'='APPROVED') OR (action='NO_SHOW_REJECTED' AND p->>'state'=p->'claim'->>'previousState' AND p->'claim'->>'status'='REJECTED')) IS NOT TRUE THEN RAISE EXCEPTION 'Invalid appointment transition' USING ERRCODE='23514';END IF;
 IF TG_OP='UPDATE' THEN previous=OLD.document->'payload';IF previous->>'state' IN ('CUSTOMER_CANCELLED','WORKER_CANCELLED','NO_SHOW_VERIFIED') OR previous->>'state'='COMPLETED' AND p->>'state'<>'NO_SHOW_REPORTED' OR previous->>'state'='NO_SHOW_REPORTED' AND action NOT IN ('NO_SHOW_APPROVED','NO_SHOW_REJECTED') OR previous->'claim'<>'null'::jsonb AND ((p->'claim')-ARRAY['status']) IS DISTINCT FROM ((previous->'claim')-ARRAY['status']) THEN RAISE EXCEPTION 'Appointment terminal state or claim evidence is immutable' USING ERRCODE='23514';END IF;IF p-ARRAY['state','version','start','end','history','claim'] IS DISTINCT FROM previous-ARRAY['state','version','start','end','history','claim'] OR (p->>'version')::integer<>(previous->>'version')::integer+1 OR (SELECT jsonb_agg(v ORDER BY n) FROM jsonb_array_elements(p->'history') WITH ORDINALITY a(v,n) WHERE n<=jsonb_array_length(previous->'history')) IS DISTINCT FROM previous->'history' THEN RAISE EXCEPTION 'Appointment history is append only' USING ERRCODE='23514';END IF;END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER jf_appointment_history BEFORE INSERT OR UPDATE OR DELETE ON "JfOperation" FOR EACH ROW EXECUTE FUNCTION jf_appointment_history();
CREATE FUNCTION jf_replacement_confirmed() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
BEGIN
 IF EXISTS(SELECT FROM "JfAppointmentSlot" s WHERE s.id=NEW.id AND s.status='CONFIRMED') AND NOT EXISTS(SELECT FROM "JfRequest" r JOIN "JfOperation" o ON o.id='appointment:'||r.id AND o."businessId"=r."businessId" WHERE r.id=NEW."requestId" AND r."businessId"=NEW."businessId" AND r.document->>'confirmedAt' IS NOT NULL AND NOT EXISTS(SELECT FROM "JfAllocation" a WHERE a."businessId"=r."businessId" AND a."requestId"=r.id AND a.status='CONFIRMED') AND o.kind='APPOINTMENT' AND o.document->'payload'->>'state'='CONFIRMED' AND (o.document->'payload'->>'start')::timestamptz>=NEW."start" AND (o.document->'payload'->>'end')::timestamptz<=NEW."end") THEN RAISE EXCEPTION 'Replacement requires confirmed scoped appointment' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE CONSTRAINT TRIGGER jf_replacement_confirmed AFTER INSERT OR UPDATE ON "JfAppointmentSlot" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION jf_replacement_confirmed();
REVOKE ALL ON FUNCTION jf_appointment_history(),jf_replacement_confirmed() FROM PUBLIC;
DO $$ BEGIN IF EXISTS(SELECT FROM pg_roles WHERE rolname='jobfray_app') THEN GRANT SELECT,INSERT,UPDATE ON "JfAppointmentSlot" TO jobfray_app;GRANT EXECUTE ON FUNCTION jf_appointment_history(),jf_replacement_confirmed() TO jobfray_app;END IF;END $$;

CREATE UNIQUE INDEX jf_direct_retry_chain ON "JfRequest"("businessId",(document->>'retryOf')) WHERE document ? 'retryOf';
