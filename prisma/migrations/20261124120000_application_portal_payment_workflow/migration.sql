ALTER TABLE "Application"
ADD COLUMN "portalTokenHash" TEXT,
ADD COLUMN "accountSetupAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "Application_portalTokenHash_key" ON "Application"("portalTokenHash");

ALTER TABLE "ApplicationFile"
ADD COLUMN "category" TEXT NOT NULL DEFAULT 'SUPPORTING_DOCUMENT';

CREATE TABLE "ApplicationPaymentSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "instructions" TEXT NOT NULL DEFAULT '',
    "paymentMethods" JSONB NOT NULL DEFAULT '[]',
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApplicationPaymentSettings_pkey" PRIMARY KEY ("id")
);
