-- Add policy v3 without rewriting any historical financial fact or migration.
-- Snapshot immutability, tenant/identity checks and the exact v2 calculation remain intact.
ALTER TABLE "JfCheckoutSnapshot" DROP CONSTRAINT "JfSnapshot_fee_policy_v2_check";
ALTER TABLE "JfCheckoutSnapshot" ADD CONSTRAINT "JfSnapshot_fee_policy_versioned_check" CHECK ((
  ("pricingPolicyVersion" = 'jobfray-platform-fees-v2-2026-11-23'
    AND "platformFeeCents" = CASE
      WHEN "document"->>'mode' = 'QUOTE' OR "underlyingSubtotalCents" IS NULL THEN 300
      WHEN "underlyingSubtotalCents" <= 3000 THEN 200
      WHEN "underlyingSubtotalCents" <= 7500 THEN 300
      WHEN "underlyingSubtotalCents" <= 15099 THEN 400 ELSE 500 END)
  OR
  ("pricingPolicyVersion" = 'jobfray-booking-fee-v3-2026-11-27'
    AND "document"->>'mode' IN ('SERVICE', 'RENTAL', 'RESERVATION')
    AND "platformFeeCents" = 300)
) IS TRUE);

-- Bind the new policy to an actual scheduled request, not merely a JSON mode label.
CREATE FUNCTION jf_snapshot_booking_request() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE request_mode text;
BEGIN
  IF NEW."pricingPolicyVersion" = 'jobfray-booking-fee-v3-2026-11-27' THEN
    SELECT mode INTO STRICT request_mode FROM "JfRequest" WHERE id=NEW."requestId" AND "businessId"=NEW."businessId";
    IF request_mode NOT IN ('SERVICE','RENTAL','RESERVATION') OR NEW.document->>'mode' IS DISTINCT FROM request_mode THEN
      RAISE EXCEPTION 'Booking fee requires a matching scheduled request' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION jf_snapshot_booking_request() FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='jobfray_app') THEN
    GRANT EXECUTE ON FUNCTION jf_snapshot_booking_request() TO jobfray_app;
  END IF;
END $$;
CREATE TRIGGER jf_snapshot_booking_request BEFORE INSERT ON "JfCheckoutSnapshot" FOR EACH ROW EXECUTE FUNCTION jf_snapshot_booking_request();
