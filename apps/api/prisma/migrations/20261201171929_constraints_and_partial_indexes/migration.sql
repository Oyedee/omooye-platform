-- PRD v1.1 section 13: constraints and partial indexes Prisma's schema language cannot express.

-- Public inventory listing, newest first
CREATE INDEX "idx_vehicle_public_inventory"
  ON "vehicles" ("created_at" DESC)
  WHERE "listing_status" = 'PUBLISHED'
    AND "availability_status" IN ('AVAILABLE', 'RESERVED');

-- Price-range filter on available stock
CREATE INDEX "idx_vehicle_price_range"
  ON "vehicles" ("price")
  WHERE "listing_status" = 'PUBLISHED'
    AND "availability_status" = 'AVAILABLE';

-- Keyword search
CREATE INDEX "idx_vehicle_search"
  ON "vehicles"
  USING GIN (to_tsvector('english', "title" || ' ' || "description"));

-- At most one primary image per vehicle
CREATE UNIQUE INDEX "idx_one_primary_image_per_vehicle"
  ON "vehicle_images" ("vehicle_id")
  WHERE "is_primary" = TRUE;

-- Expiring reservations (AM-13)
CREATE INDEX "idx_vehicle_reservation_expiry"
  ON "vehicles" ("reserved_until")
  WHERE "availability_status" = 'RESERVED';

-- Prices greater than zero (BR-007)
ALTER TABLE "vehicles"
  ADD CONSTRAINT "vehicles_price_positive" CHECK ("price" > 0);

-- Phone numbers in E.164 (AM-17, BR-020)
ALTER TABLE "customers"
  ADD CONSTRAINT "customers_phone_e164" CHECK ("phone" ~ '^\+[1-9][0-9]{7,14}$');

-- Website enquiries need recorded consent (AM-07, BR-017)
ALTER TABLE "enquiries"
  ADD CONSTRAINT "enquiries_website_consent"
  CHECK ("source" <> 'WEBSITE' OR ("consent_at" IS NOT NULL AND "consent_version" IS NOT NULL));
