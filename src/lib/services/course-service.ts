import { prisma } from "@/lib/db/prisma";
import { ensureLearnerProfileForRecordId } from "@/lib/services/learner-service";

export function listCourses(includeDraft = false) {
  return prisma.course.findMany({
    where: includeDraft
      ? { catalogItem: { category: "Courses" } }
      : { status: "PUBLISHED", catalogItem: { category: "Courses" } },
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    include: {
      _count: { select: { lessons: true, enrollments: true, cohorts: true } },
      instructors: { include: { instructor: { select: { firstName: true, lastName: true } } } },
    },
  });
}

export function getCourseById(id: string, includeUnpublishedContent = false) {
  const materialVisibility = includeUnpublishedContent ? {} : { where: { isPublished: true } };
  return prisma.course.findFirst({
    where: { id, catalogItem: { category: "Courses" } },
    include: {
      lessons: {
        ...(includeUnpublishedContent ? {} : { where: { status: "PUBLISHED" as const } }),
        orderBy: { sortOrder: "asc" },
        include: {
          materials: {
            ...materialVisibility,
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          },
        },
      },
      cohorts: { orderBy: { startsAt: "asc" } },
      instructors: { include: { instructor: { select: { firstName: true, lastName: true } } } },
      materials: {
        where: { ...(includeUnpublishedContent ? {} : { isPublished: true }), lessonId: null },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      },
      _count: { select: { enrollments: true, lessons: true } },
    },
  });
}

export async function getLearnerEnrollment(courseId: string, learnerId: string) {
  learnerId = await ensureLearnerProfileForRecordId(learnerId);
  return prisma.enrollment.findFirst({
    where: {
      courseId,
      learnerId,
      status: { notIn: ["REJECTED", "WITHDRAWN"] },
    },
    orderBy: { appliedAt: "desc" },
  });
}



