-- One diary per therapist: working hours move from each practice profile to
-- the person. Every existing weekly time becomes a range for its practice
-- (start to start + that practice's session length), so nothing anyone sees
-- changes. TherapistWeeklyTime stays, read only, for one release.
CREATE TABLE "TherapistHours" (
    "id" BIGSERIAL NOT NULL,
    "userId" BIGINT NOT NULL,
    "tenantId" BIGINT,
    "weekday" INTEGER NOT NULL,
    "start" VARCHAR(5) NOT NULL,
    "end" VARCHAR(5) NOT NULL,
    "allowsOnline" BOOLEAN NOT NULL DEFAULT true,
    "allowsInPerson" BOOLEAN NOT NULL DEFAULT false,
    "locationId" BIGINT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TherapistHours_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TherapistHours_userId_tenantId_idx" ON "TherapistHours"("userId", "tenantId");

ALTER TABLE "TherapistHours" ADD CONSTRAINT "TherapistHours_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TherapistHours" ADD CONSTRAINT "TherapistHours_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TherapistHours" ADD CONSTRAINT "TherapistHours_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "PracticeLocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- A session that would run past midnight ends at 23:59 instead of wrapping.
INSERT INTO "TherapistHours" ("userId", "tenantId", "weekday", "start", "end", "allowsOnline", "allowsInPerson", "locationId")
SELECT p."userId", w."tenantId", w."weekday", w."start",
       CASE WHEN (w."start"::time + make_interval(mins => t."sessionLengthMinutes")) <= w."start"::time
            THEN '23:59'
            ELSE to_char(w."start"::time + make_interval(mins => t."sessionLengthMinutes"), 'HH24:MI') END,
       w."allowsOnline", w."allowsInPerson", w."locationId"
FROM "TherapistWeeklyTime" w
JOIN "Profile" p ON p."id" = w."profileId"
JOIN "ConsultTherapistProfile" t ON t."profileId" = w."profileId"
WHERE p."userId" IS NOT NULL;
