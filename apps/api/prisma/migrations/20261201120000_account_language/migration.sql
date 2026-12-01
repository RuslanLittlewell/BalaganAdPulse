CREATE TYPE "language" AS ENUM ('ru', 'en');

ALTER TABLE "app_user" ADD COLUMN "language" "language";
