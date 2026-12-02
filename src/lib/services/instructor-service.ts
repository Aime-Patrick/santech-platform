import { prisma } from "@/lib/db/prisma";

const instructorCohortFilter = (userId: string) => ({
  OR: [
    { instructors: { some: { instructorId: userId } } },
    { course: { instructors: { some: { instructorId: userId } } } },
    { program: { programCourses: { some: { course: { instructors: { some: { instructorId: userId } } } } } } },
  ],
});

export function listInstructorCohorts(userId: string, includeAll = false) {
  return prisma.cohort.findMany({
    where: includeAll ? undefined : instructorCohortFilter(userId),
    orderBy: [{ status: "asc" }, { startsAt: "asc" }],
    include: {
      course: { select: { id: true, title: true, slug: true } },
      program: { select: { id: true, title: true, programCourses: { select: { course: { select: { id: true, title: true, slug: true } } } } } },
      members: { include: { learner: { select: { id: true, firstName: true, lastName: true } } } },
      _count: { select: { members: true, attendance: true } },
    },
  });
}

export function getInstructorCohort(cohortId: string, userId: string, includeAll = false) {
  return prisma.cohort.findFirst({
    where: { id: cohortId, ...(includeAll ? {} : instructorCohortFilter(userId)) },
    include: {
      course: { include: { lessons: { orderBy: { sortOrder: "asc" } } } },
      program: {
        select: {
          id: true,
          title: true,
          programCourses: {
            orderBy: { sortOrder: "asc" },
            select: { course: { include: { lessons: { orderBy: { sortOrder: "asc" } } } } },
          },
        },
      },
      members: { include: { learner: { select: { id: true, firstName: true, lastName: true, email: true } } } },
      attendance: { orderBy: { sessionDate: "desc" }, include: { learner: { select: { id: true } }, lesson: { select: { id: true, title: true } } } },
    },
  });
}

export function getCohortGrades(courseId: string | null, programId: string | null, learnerIds: string[]) {
  return prisma.grade.findMany({
    where: {
      learnerId: { in: learnerIds },
      lesson: courseId ? { courseId } : { course: { programCourses: { some: { programId: programId ?? "" } } } },
    },
    include: { lesson: { select: { id: true, title: true } }, learner: { select: { id: true } } },
  });
}

export function listInstructors() {
  return prisma.user.findMany({
    where: { status: "ACTIVE", roles: { some: { role: { key: "instructor", isActive: true } } } },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    select: { id: true, firstName: true, lastName: true, email: true },
  });
}
