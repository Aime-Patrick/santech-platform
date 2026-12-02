ALTER TABLE "Application"
ADD COLUMN "portalTokenIssuedAt" TIMESTAMP(3),
ADD COLUMN "portalTokenExpiresAt" TIMESTAMP(3);

-- Keep links already emailed before token rotation working for a short grace period.
UPDATE "Application"
SET "portalTokenIssuedAt" = CURRENT_TIMESTAMP,
    "portalTokenExpiresAt" = CURRENT_TIMESTAMP + INTERVAL '30 days'
WHERE "portalTokenHash" IS NOT NULL;

CREATE INDEX "Application_portalTokenExpiresAt_idx"
ON "Application"("portalTokenExpiresAt");
