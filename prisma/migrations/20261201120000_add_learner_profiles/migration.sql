-- Separate learner records from login accounts while retaining existing learner IDs.
CREATE TYPE "LearnerRecordStatus" AS ENUM ('ACTIVE', 'INACTIVE');

CREATE TABLE "LearnerProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "externalRef" TEXT,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "schoolName" TEXT,
    "notes" TEXT,
    "status" "LearnerRecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LearnerProfile_pkey" PRIMARY KEY ("id")
);

-- Preserve every existing learner's history by keeping the profile ID equal to the old User ID.
INSERT INTO "LearnerProfile" ("id", "userId", "firstName", "lastName", "email", "phone", "source")
SELECT DISTINCT u."id", u."id", u."firstName", u."lastName", u."email", u."phone", 'ACCOUNT'
FROM "User" u
WHERE u."id" IN (
    SELECT "learnerId" FROM "Enrollment"
    UNION SELECT "learnerId" FROM "CohortMember"
    UNION SELECT "learnerId" FROM "LessonProgress"
    UNION SELECT "learnerId" FROM "Grade"
    UNION SELECT "learnerId" FROM "Attendance"
    UNION SELECT "learnerId" FROM "Certificate"
    UNION SELECT "learnerId" FROM "CourseReview"
    UNION SELECT "learnerId" FROM "CourseComment"
    UNION SELECT "applicantId" FROM "Application"
    UNION SELECT ur."userId" FROM "UserRole" ur JOIN "Role" r ON r."id" = ur."roleId" WHERE r."key" = 'learner'
);

CREATE UNIQUE INDEX "LearnerProfile_userId_key" ON "LearnerProfile"("userId");
CREATE INDEX "LearnerProfile_email_idx" ON "LearnerProfile"("email");
CREATE INDEX "LearnerProfile_externalRef_idx" ON "LearnerProfile"("externalRef");
CREATE INDEX "LearnerProfile_status_lastName_firstName_idx" ON "LearnerProfile"("status", "lastName", "firstName");

ALTER TABLE "Application" ADD COLUMN "learnerProfileId" TEXT;

-- Existing applications point to the profile that was backfilled from their applicant account.
UPDATE "Application" SET "learnerProfileId" = "applicantId";
CREATE INDEX "Application_learnerProfileId_idx" ON "Application"("learnerProfileId");

ALTER TABLE "CohortMember" DROP CONSTRAINT "CohortMember_learnerId_fkey";
ALTER TABLE "Enrollment" DROP CONSTRAINT "Enrollment_learnerId_fkey";
ALTER TABLE "LessonProgress" DROP CONSTRAINT "LessonProgress_learnerId_fkey";
ALTER TABLE "Grade" DROP CONSTRAINT "Grade_learnerId_fkey";
ALTER TABLE "Attendance" DROP CONSTRAINT "Attendance_learnerId_fkey";
ALTER TABLE "Certificate" DROP CONSTRAINT "Certificate_learnerId_fkey";
ALTER TABLE "CourseReview" DROP CONSTRAINT "CourseReview_learnerId_fkey";
ALTER TABLE "CourseComment" DROP CONSTRAINT "CourseComment_learnerId_fkey";

ALTER TABLE "CohortMember" ADD CONSTRAINT "CohortMember_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "LearnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "LearnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LessonProgress" ADD CONSTRAINT "LessonProgress_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "LearnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Grade" ADD CONSTRAINT "Grade_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "LearnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "LearnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "LearnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CourseReview" ADD CONSTRAINT "CourseReview_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "LearnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CourseComment" ADD CONSTRAINT "CourseComment_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "LearnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LearnerProfile" ADD CONSTRAINT "LearnerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LearnerProfile" ADD CONSTRAINT "LearnerProfile_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Application" ADD CONSTRAINT "Application_learnerProfileId_fkey" FOREIGN KEY ("learnerProfileId") REFERENCES "LearnerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
