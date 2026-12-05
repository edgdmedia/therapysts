-- Desk becomes paid (Starter and up). Practices already using Desk keep it on
-- the free plan; profile-only accounts (onboardingIntent PROFILE) do not.
ALTER TABLE "Tenant" ADD COLUMN "legacyFreeDesk" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Tenant" SET "legacyFreeDesk" = true WHERE "onboardingIntent" = 'PRACTICE';

-- Assessments are Free or Premium, set per assessment. All start Free.
ALTER TABLE "AssessmentInstrument" ADD COLUMN "access" VARCHAR(10) NOT NULL DEFAULT 'FREE';
