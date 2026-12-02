ALTER TABLE "lead_column" ADD COLUMN "success" BOOLEAN NOT NULL DEFAULT false;

UPDATE "lead_column" SET "success" = true WHERE lower(btrim("name")) = 'closed won';

ALTER TYPE "summary_tile" ADD VALUE 'Q_LEADS';
ALTER TYPE "summary_tile" ADD VALUE 'Q_RESULTS';
ALTER TYPE "summary_tile" ADD VALUE 'CPQL';
ALTER TYPE "summary_tile" ADD VALUE 'CLIENTS';
ALTER TYPE "summary_tile" ADD VALUE 'CAC';
ALTER TYPE "summary_tile" ADD VALUE 'SALES';
ALTER TYPE "summary_tile" ADD VALUE 'ROAS';

ALTER TABLE "project" ADD COLUMN "q_column" VARCHAR(36);
