ALTER TABLE "Enrollment"
ADD COLUMN "applicationId" TEXT;

CREATE UNIQUE INDEX "Enrollment_applicationId_courseId_key"
ON "Enrollment"("applicationId", "courseId");

ALTER TABLE "Enrollment"
ADD CONSTRAINT "Enrollment_applicationId_fkey"
FOREIGN KEY ("applicationId") REFERENCES "Application"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
