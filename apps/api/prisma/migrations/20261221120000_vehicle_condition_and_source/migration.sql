-- The client's condition list replaces Brand new / Foreign used / Locally used.
-- Brand new cars become New (zero miles); both used kinds become Used (clean, no salvage history).
ALTER TYPE "VehicleCondition" RENAME TO "VehicleCondition_old";
CREATE TYPE "VehicleCondition" AS ENUM ('NEW_ZERO_MILES', 'USED_CLEAN', 'SALVAGE');
ALTER TABLE "vehicles" ALTER COLUMN "condition" TYPE "VehicleCondition" USING (
  CASE "condition"::text WHEN 'BRAND_NEW' THEN 'NEW_ZERO_MILES' ELSE 'USED_CLEAN' END
)::"VehicleCondition";
DROP TYPE "VehicleCondition_old";

-- Where the dealership bought each vehicle; unknown for cars listed before this field.
CREATE TYPE "VehicleSource" AS ENUM ('DEALERSHIP', 'AUCTION', 'INDIVIDUAL');
ALTER TABLE "vehicles" ADD COLUMN "source" "VehicleSource";
