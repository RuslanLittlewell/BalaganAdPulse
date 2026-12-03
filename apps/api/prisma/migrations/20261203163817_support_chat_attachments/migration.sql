-- AlterTable
ALTER TABLE "support_message" ADD COLUMN     "attachment_bytes" INTEGER,
ADD COLUMN     "attachment_key" TEXT,
ADD COLUMN     "attachment_name" TEXT;
