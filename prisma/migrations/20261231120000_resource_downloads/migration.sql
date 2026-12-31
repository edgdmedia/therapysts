-- Who asked for a free resource on the public site, and whether they agreed to updates.
CREATE TABLE "ResourceDownload" (
    "id" BIGSERIAL NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "marketingConsent" BOOLEAN NOT NULL,
    "source" VARCHAR(60) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResourceDownload_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ResourceDownload_email_idx" ON "ResourceDownload"("email");
