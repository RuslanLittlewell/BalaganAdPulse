-- CreateEnum
CREATE TYPE "support_conversation_status" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "support_message_author" AS ENUM ('MEMBER', 'SUPPORT');

-- AlterEnum
ALTER TYPE "notification_kind" ADD VALUE 'SUPPORT_REPLY';

-- CreateTable
CREATE TABLE "support_conversation" (
    "id" TEXT NOT NULL,
    "membership_id" TEXT NOT NULL,
    "status" "support_conversation_status" NOT NULL DEFAULT 'OPEN',
    "thread_id" INTEGER,
    "awaiting_emailed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "support_conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_message" (
    "id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "author" "support_message_author" NOT NULL,
    "text" TEXT NOT NULL,
    "client_id" TEXT,
    "telegram_message_id" INTEGER,
    "posted_at" TIMESTAMP(3),
    "post_failed_at" TIMESTAMP(3),
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "support_conversation_membership_id_key" ON "support_conversation"("membership_id");

-- CreateIndex
CREATE UNIQUE INDEX "support_conversation_thread_id_key" ON "support_conversation"("thread_id");

-- CreateIndex
CREATE INDEX "support_message_conversation_id_created_at_idx" ON "support_message"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "support_message_author_posted_at_post_failed_at_idx" ON "support_message"("author", "posted_at", "post_failed_at");

-- CreateIndex
CREATE UNIQUE INDEX "support_message_conversation_id_client_id_key" ON "support_message"("conversation_id", "client_id");

-- CreateIndex
CREATE UNIQUE INDEX "support_message_conversation_id_telegram_message_id_key" ON "support_message"("conversation_id", "telegram_message_id");

-- AddForeignKey
ALTER TABLE "support_conversation" ADD CONSTRAINT "support_conversation_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_message" ADD CONSTRAINT "support_message_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "support_conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
