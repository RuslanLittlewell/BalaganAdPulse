CREATE TABLE "onboarding_step_open" (
    "membership_id" TEXT NOT NULL,
    "step" VARCHAR(32) NOT NULL,
    "opened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "onboarding_step_open_pkey" PRIMARY KEY ("membership_id","step")
);

CREATE TABLE "onboarding_reminder" (
    "membership_id" TEXT NOT NULL,
    "step" VARCHAR(32) NOT NULL,
    "last_sent_at" TIMESTAMP(3) NOT NULL,
    "sent_count" INTEGER NOT NULL,

    CONSTRAINT "onboarding_reminder_pkey" PRIMARY KEY ("membership_id","step")
);

ALTER TABLE "onboarding_step_open" ADD CONSTRAINT "onboarding_step_open_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "onboarding_reminder" ADD CONSTRAINT "onboarding_reminder_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;
