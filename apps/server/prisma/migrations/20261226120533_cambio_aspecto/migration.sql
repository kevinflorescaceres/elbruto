-- Un cambio de aspecto para cada peleon, los de antes incluidos. Los bots no tienen dueno que lo gaste.
ALTER TABLE "Brute" ADD COLUMN "cambioAspecto" BOOLEAN NOT NULL DEFAULT true;
UPDATE "Brute" SET "cambioAspecto" = false WHERE "isBot";
