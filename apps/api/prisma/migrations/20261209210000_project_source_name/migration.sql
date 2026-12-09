CREATE TABLE "project_source_name" (
    "project_id" TEXT NOT NULL,
    "provider" VARCHAR(16) NOT NULL,
    "account_id" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_source_name_pkey" PRIMARY KEY ("project_id","provider","account_id")
);

ALTER TABLE "project_source_name" ADD CONSTRAINT "project_source_name_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "project_source_name" ("project_id", "provider", "account_id", "name")
SELECT "project_id", "provider", "account_id", "name" FROM "project_integration" WHERE "name" IS NOT NULL;

ALTER TABLE "project_integration" DROP COLUMN "name";
