CREATE TYPE "ApplicationPaymentStatus" AS ENUM (
  'UNCONFIRMED',
  'NOT_REQUIRED',
  'DUE',
  'PROOF_SUBMITTED',
  'VERIFIED',
  'REJECTED'
);

ALTER TABLE "CatalogItem"
  ADD COLUMN "feeAmount" INTEGER,
  ADD COLUMN "feeCurrency" TEXT NOT NULL DEFAULT 'RWF';

ALTER TABLE "Application"
  ADD COLUMN "feeAmount" INTEGER,
  ADD COLUMN "feeCurrency" TEXT NOT NULL DEFAULT 'RWF',
  ADD COLUMN "paymentStatus" "ApplicationPaymentStatus" NOT NULL DEFAULT 'UNCONFIRMED',
  ADD COLUMN "paymentReviewedAt" TIMESTAMP(3),
  ADD COLUMN "paymentReviewedById" TEXT,
  ADD COLUMN "paymentReviewNote" TEXT;

CREATE INDEX "Application_paymentStatus_submittedAt_idx"
  ON "Application"("paymentStatus", "submittedAt");

ALTER TABLE "Application"
  ADD CONSTRAINT "Application_paymentReviewedById_fkey"
  FOREIGN KEY ("paymentReviewedById") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

UPDATE "Application" AS application
SET "paymentStatus" = 'PROOF_SUBMITTED'
WHERE EXISTS (
  SELECT 1
  FROM "ApplicationFile" AS file
  WHERE file."applicationId" = application."id"
    AND file."category" = 'PAYMENT_PROOF'
);

UPDATE "Application"
SET "paymentStatus" = 'NOT_REQUIRED'
WHERE "type" <> 'TRAINING';
