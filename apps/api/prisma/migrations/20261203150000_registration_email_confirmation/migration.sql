ALTER TABLE "trial_signup" ADD COLUMN "telegram" TEXT;

CREATE TABLE "pending_registration" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pending_registration_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "pending_registration_email_key" ON "pending_registration"("email");

CREATE UNIQUE INDEX "pending_registration_token_hash_key" ON "pending_registration"("token_hash");
