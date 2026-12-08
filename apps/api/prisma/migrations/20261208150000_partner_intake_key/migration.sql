CREATE TABLE "partner_intake_key" (
    "id" TEXT NOT NULL,
    "membership_id" TEXT NOT NULL,
    "key" VARCHAR(64) NOT NULL,
    "allowed_sites" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "rotated_at" TIMESTAMP(3),

    CONSTRAINT "partner_intake_key_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "partner_intake_key_membership_id_key" ON "partner_intake_key"("membership_id");

CREATE UNIQUE INDEX "partner_intake_key_key_key" ON "partner_intake_key"("key");

ALTER TABLE "partner_intake_key" ADD CONSTRAINT "partner_intake_key_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;
