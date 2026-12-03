-- CreateTable
CREATE TABLE "project_kpi_month" (
    "project_id" TEXT NOT NULL,
    "month" DATE NOT NULL,

    CONSTRAINT "project_kpi_month_pkey" PRIMARY KEY ("project_id","month")
);

-- AddForeignKey
ALTER TABLE "project_kpi_month" ADD CONSTRAINT "project_kpi_month_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "project_kpi_month" ("project_id", "month")
SELECT DISTINCT p."id", date_trunc('month', p."created_at")::date
FROM "project" p
JOIN "project_kpi" k ON k."project_id" = p."id";

-- AlterTable
ALTER TABLE "project_kpi" ADD COLUMN "month" DATE;

UPDATE "project_kpi" k
SET "month" = date_trunc('month', p."created_at")::date
FROM "project" p
WHERE p."id" = k."project_id";

ALTER TABLE "project_kpi" ALTER COLUMN "month" SET NOT NULL;

-- DropForeignKey
ALTER TABLE "project_kpi" DROP CONSTRAINT "project_kpi_project_id_fkey";

-- DropIndex
DROP INDEX "project_kpi_project_id_position_idx";

-- CreateIndex
CREATE INDEX "project_kpi_project_id_month_position_idx" ON "project_kpi"("project_id", "month", "position");

-- AddForeignKey
ALTER TABLE "project_kpi" ADD CONSTRAINT "project_kpi_project_id_month_fkey" FOREIGN KEY ("project_id", "month") REFERENCES "project_kpi_month"("project_id", "month") ON DELETE CASCADE ON UPDATE CASCADE;
