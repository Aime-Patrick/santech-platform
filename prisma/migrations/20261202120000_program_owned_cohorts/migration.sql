-- Cohorts now belong to a program. Keep the former course relation nullable
-- for historical cohorts that cannot be mapped to one program without guessing.
ALTER TABLE "Cohort"
ADD COLUMN "programId" TEXT;

ALTER TABLE "Cohort"
ALTER COLUMN "courseId" DROP NOT NULL;

WITH "course_program_counts" AS (
  SELECT "courseId", MIN("programId") AS "programId", COUNT(*) AS "programCount"
  FROM "CatalogProgramCourse"
  GROUP BY "courseId"
)
UPDATE "Cohort" AS cohort
SET "programId" = mapping."programId",
    "courseId" = NULL
FROM "course_program_counts" AS mapping
WHERE cohort."courseId" = mapping."courseId"
  AND mapping."programCount" = 1;

CREATE INDEX "Cohort_programId_status_startsAt_idx"
ON "Cohort"("programId", "status", "startsAt");

CREATE INDEX "Cohort_programId_name_idx"
ON "Cohort"("programId", "name");

ALTER TABLE "Cohort"
ADD CONSTRAINT "Cohort_programId_fkey"
FOREIGN KEY ("programId") REFERENCES "CatalogItem"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
