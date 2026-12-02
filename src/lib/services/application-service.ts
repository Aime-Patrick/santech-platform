import { prisma } from "@/lib/db/prisma";

export const APPLICATION_FILE_MAX_BYTES = 10 * 1024 * 1024;
export const APPLICATION_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"] as const;

export async function quoteApplicationFee(courseIds: string[]) {
  const uniqueCourseIds = [...new Set(courseIds.filter(Boolean))];
  if (!uniqueCourseIds.length) return { amount: 0, currency: "RWF" };

  const courses = await prisma.course.findMany({
    where: { id: { in: uniqueCourseIds } },
    select: {
      id: true,
      catalogItem: { select: { feeAmount: true, feeCurrency: true } },
      programCourses: {
        select: { program: { select: { id: true, feeAmount: true, feeCurrency: true } } },
      },
    },
  });

  const selectedPrograms = new Map<string, { amount: number; currency: string }>();
  const unlinkedCourseFees: Array<{ amount: number; currency: string }> = [];
  for (const course of courses) {
    const override = course.catalogItem?.feeAmount;
    const courseCurrency = course.catalogItem?.feeCurrency ?? "RWF";
    if (course.programCourses.length === 0 && override == null) {
      throw new Error("This course is not linked to a program fee. Link it to a program or set a course fee before accepting applications.");
    }
    if (course.programCourses.length > 1) {
      if (override == null) throw new Error("This course belongs to multiple programs with different possible fees. Set a course fee override before accepting applications.");
      unlinkedCourseFees.push({ amount: override, currency: courseCurrency });
      continue;
    }
    if (course.programCourses.length === 0) {
      if (override != null) unlinkedCourseFees.push({ amount: override, currency: courseCurrency });
      continue;
    }

    for (const { program } of course.programCourses) {
      const amount = override ?? program.feeAmount;
      if (amount == null) continue;
      const existing = selectedPrograms.get(program.id);
      const fee = { amount, currency: override == null ? program.feeCurrency : courseCurrency };
      if (existing && (existing.amount !== fee.amount || existing.currency !== fee.currency)) {
        throw new Error("A selected program has inconsistent fee settings.");
      }
      selectedPrograms.set(program.id, fee);
    }
  }
  const fees = [...selectedPrograms.values(), ...unlinkedCourseFees];
  const currency = fees[0]?.currency ?? "RWF";
  if (fees.some((fee) => fee.currency !== currency)) throw new Error("Selected programs use different fee currencies.");
  return { amount: fees.reduce((total, fee) => total + fee.amount, 0), currency };
}

export function listPublishedCoursesForApplication() {
  return prisma.course.findMany({ where: { status: "PUBLISHED", catalogItem: { category: "Courses" } }, orderBy: { title: "asc" }, select: { id: true, title: true, slug: true } });
}

export function listLearnerApplications(applicantId: string) {
  return prisma.application.findMany({ where: { applicantId }, orderBy: { updatedAt: "desc" }, include: { course: { select: { id: true, title: true } }, cohort: { select: { id: true, name: true } }, files: { select: { id: true, name: true, mimeType: true, bytes: true, secureUrl: true } } } });
}

export function listApplicationsForReview() {
  return prisma.application.findMany({ orderBy: { updatedAt: "desc" }, include: { applicant: { select: { id: true, firstName: true, lastName: true, email: true } }, course: { select: { id: true, title: true, programCourses: { select: { program: { select: { id: true, title: true } } } } } }, cohort: { select: { id: true, name: true } }, files: { select: { id: true, name: true, mimeType: true, bytes: true, secureUrl: true, category: true, createdAt: true } }, reviewedBy: { select: { firstName: true, lastName: true } }, paymentReviewedBy: { select: { firstName: true, lastName: true } } } });
}
