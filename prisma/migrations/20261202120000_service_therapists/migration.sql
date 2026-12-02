-- CreateTable
CREATE TABLE "ConsultServiceTherapist" (
    "id" BIGSERIAL NOT NULL,
    "tenantId" BIGINT NOT NULL,
    "serviceId" BIGINT NOT NULL,
    "profileId" BIGINT NOT NULL,

    CONSTRAINT "ConsultServiceTherapist_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ConsultServiceTherapist_serviceId_profileId_key" ON "ConsultServiceTherapist"("serviceId", "profileId");
CREATE INDEX "ConsultServiceTherapist_tenantId_profileId_idx" ON "ConsultServiceTherapist"("tenantId", "profileId");

-- AddForeignKey
ALTER TABLE "ConsultServiceTherapist" ADD CONSTRAINT "ConsultServiceTherapist_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "ConsultService"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ConsultServiceTherapist" ADD CONSTRAINT "ConsultServiceTherapist_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "ConsultTherapistProfile"("profileId") ON DELETE CASCADE ON UPDATE CASCADE;
