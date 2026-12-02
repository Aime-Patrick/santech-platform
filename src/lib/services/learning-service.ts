import { prisma } from "@/lib/db/prisma";
import { ensureLearnerProfileForRecordId } from "@/lib/services/learner-service";

export async function getLearnerDashboard(learnerId: string) {
  learnerId = await ensureLearnerProfileForRecordId(learnerId);
  const enrollments = await prisma.enrollment.findMany({
    where: { learnerId },
    orderBy: { appliedAt: "desc" },
    include: {
      course: {
        include: {
          lessons: { select: { id: true, title: true, sortOrder: true }, orderBy: { sortOrder: "asc" } },
          catalogItem: { select: { imageAsset: { select: { url: true, alternativeText: true } } } },
          programCourses: {
            orderBy: { sortOrder: "asc" },
            select: { program: { select: { title: true } } },
          },
        },
      },
      cohort: { select: { name: true, startsAt: true, endsAt: true } },
    },
  });
  const courseIds = [...new Set(enrollments.map((enrollment) => enrollment.courseId))];
  const cohortIds = [...new Set(enrollments.map((enrollment) => enrollment.cohortId).filter((id): id is string => Boolean(id)))];
  const [progress, attendance] = await Promise.all([
    prisma.lessonProgress.findMany({ where: { learnerId, lesson: { courseId: { in: courseIds } } }, select: { lessonId: true, completedAt: true } }),
    prisma.attendance.findMany({ where: { learnerId, cohortId: { in: cohortIds } }, select: { cohortId: true, status: true } }),
  ]);

  return enrollments.map((enrollment) => {
    const completedLessons = progress.filter((item) => item.completedAt && enrollment.course.lessons.some((lesson) => lesson.id === item.lessonId));
    const courseAttendance = attendance.filter((item) => item.cohortId === enrollment.cohortId);
    return {
      ...enrollment,
      completedLessonCount: completedLessons.length,
      lessonCount: enrollment.course.lessons.length,
      attendanceCount: courseAttendance.length,
      presentAttendanceCount: courseAttendance.filter((item) => item.status === "PRESENT" || item.status === "LATE").length,
    };
  });
}

export async function getLearnerAttendance(learnerId: string) {
  learnerId = await ensureLearnerProfileForRecordId(learnerId);
  return prisma.attendance.findMany({
    where: { learnerId },
    orderBy: { sessionDate: "desc" },
    include: {
      cohort: { include: { program: { select: { title: true } }, course: { select: { title: true } } } },
      lesson: { select: { title: true } },
    },
  });
}

export async function getCompletedLessonIds(courseId: string, learnerId: string) {
  learnerId = await ensureLearnerProfileForRecordId(learnerId);
  return prisma.lessonProgress.findMany({
    where: { learnerId, lesson: { courseId, status: "PUBLISHED" }, completedAt: { not: null } },
    select: { lessonId: true },
  });
}

export function getCourseEnrolledTrainees(courseId: string) {
  return prisma.enrollment.findMany({
    where: { courseId, status: { in: ["APPROVED", "ACTIVE", "COMPLETED"] } },
    orderBy: { appliedAt: "asc" },
    include: {
      learner: { select: { id: true, firstName: true, lastName: true, email: true } },
      cohort: { select: { name: true } },
    },
  });
}

