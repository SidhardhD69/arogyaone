ALTER TABLE "user".addresses ADD COLUMN IF NOT EXISTS line1 TEXT NOT NULL DEFAULT '';
ALTER TABLE "user".addresses ADD COLUMN IF NOT EXISTS line2 TEXT;
ALTER TABLE "user".addresses ADD COLUMN IF NOT EXISTS state TEXT;

UPDATE "user".addresses SET line1 = COALESCE(line1, ''), city = COALESCE(city, ''), pincode = COALESCE(pincode, '');

ALTER TABLE "user".addresses ALTER COLUMN city SET NOT NULL;
ALTER TABLE "user".addresses ALTER COLUMN pincode SET NOT NULL;
