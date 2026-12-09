CREATE TABLE "onboarding_skip" (
    "membership_id" TEXT NOT NULL,
    "step" VARCHAR(32) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "onboarding_skip_pkey" PRIMARY KEY ("membership_id","step")
);

ALTER TABLE "onboarding_skip" ADD CONSTRAINT "onboarding_skip_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;
