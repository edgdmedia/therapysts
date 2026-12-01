-- CreateTable
CREATE TABLE "Consent" (
    "id" BIGSERIAL NOT NULL,
    "subjectType" VARCHAR(10) NOT NULL,
    "subjectId" BIGINT NOT NULL,
    "tenantId" BIGINT,
    "consentType" VARCHAR(30) NOT NULL,
    "noticeVersion" VARCHAR(60) NOT NULL,
    "noticeHash" CHAR(64) NOT NULL,
    "method" VARCHAR(30) NOT NULL,
    "note" TEXT,
    "recordedByProfileId" BIGINT,
    "givenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawnAt" TIMESTAMP(3),
    "withdrawalNote" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,

    CONSTRAINT "Consent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Consent_subjectType_subjectId_consentType_idx" ON "Consent"("subjectType", "subjectId", "consentType");
CREATE INDEX "Consent_tenantId_consentType_idx" ON "Consent"("tenantId", "consentType");
CREATE INDEX "Consent_withdrawnAt_idx" ON "Consent"("withdrawnAt");

-- AlterTable: meet.jit.si as a last-resort video fallback is off unless the practice turns it on.
ALTER TABLE "Tenant" ADD COLUMN "allowPublicJitsi" BOOLEAN NOT NULL DEFAULT false;
