-- A building can keep where it is on the map, next to its typed address.
ALTER TABLE "Workspace" ADD COLUMN "latitude" DOUBLE PRECISION,
ADD COLUMN "longitude" DOUBLE PRECISION;
