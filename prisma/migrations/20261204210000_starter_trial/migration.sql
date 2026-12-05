-- The 14-day Starter trial, once per practice (feedback #23).
ALTER TABLE "Tenant" ADD COLUMN "trialStartedAt" TIMESTAMP(3);
ALTER TYPE "ComplimentaryReason" ADD VALUE 'TRIAL';
