import { prisma } from "@/lib/db/prisma";

export async function ensureLearnerProfileForRecordId(recordId: string) {
  const profile = await prisma.learnerProfile.findUnique({ where: { id: recordId }, select: { id: true } });
  if (profile) return profile.id;
  const account = await prisma.user.findUnique({ where: { id: recordId }, select: { id: true, firstName: true, lastName: true, email: true, phone: true } });
  if (!account) throw new Error("Learner record was not found.");
  const ensured = await prisma.learnerProfile.upsert({
    where: { userId: account.id },
    update: { firstName: account.firstName, lastName: account.lastName, email: account.email, phone: account.phone },
    create: { id: account.id, userId: account.id, firstName: account.firstName, lastName: account.lastName, email: account.email, phone: account.phone, source: "ACCOUNT" },
    select: { id: true },
  });
  return ensured.id;
}

export async function listLearnerRecords() {
  return prisma.learnerProfile.findMany({
    orderBy: [{ updatedAt: "desc" }, { lastName: "asc" }],
    take: 500,
    include: {
      account: { select: { id: true, status: true } },
      enrollments: {
        orderBy: { appliedAt: "desc" },
        take: 8,
        include: {
          course: { select: { id: true, title: true, programCourses: { select: { program: { select: { id: true, title: true } } } } } },
          cohort: { select: { id: true, name: true } },
        },
      },
      applications: {
        orderBy: { updatedAt: "desc" },
        take: 1,
        select: {
          id: true,
          type: true,
          status: true,
          paymentStatus: true,
          feeAmount: true,
          feeCurrency: true,
        },
      },
    },
  });
}

export async function getLearnerRecordDetails(learnerId: string) {
  return prisma.learnerProfile.findUnique({
    where: { id: learnerId },
    include: {
      account: { select: { id: true, status: true, createdAt: true } },
      createdBy: { select: { firstName: true, lastName: true } },
      enrollments: {
        orderBy: { appliedAt: "desc" },
        include: {
          course: { select: { id: true, title: true, programCourses: { select: { program: { select: { id: true, title: true } } } } } },
          cohort: { select: { id: true, name: true } },
          application: { select: { id: true, status: true, paymentStatus: true, feeAmount: true, feeCurrency: true } },
        },
      },
      applications: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          type: true,
          status: true,
          coverLetter: true,
          reviewNotes: true,
          submittedAt: true,
          reviewedAt: true,
          feeAmount: true,
          feeCurrency: true,
          paymentStatus: true,
          paymentReviewNote: true,
          paymentReviewedAt: true,
          course: { select: { id: true, title: true } },
          cohort: { select: { id: true, name: true } },
          files: { orderBy: { createdAt: "desc" }, select: { id: true, name: true, mimeType: true, bytes: true, category: true, createdAt: true } },
        },
      },
      attendanceRecords: { orderBy: { sessionDate: "desc" }, select: { id: true, sessionDate: true, status: true, notes: true, cohort: { select: { name: true } }, lesson: { select: { title: true } } } },
      grades: { orderBy: { updatedAt: "desc" }, select: { id: true, score: true, feedback: true, updatedAt: true, lesson: { select: { title: true, course: { select: { title: true } } } } } },
      certificates: { orderBy: { issuedAt: "desc" }, select: { id: true, certificateNo: true, status: true, issuedAt: true, revokedAt: true, course: { select: { title: true } } } },
    },
  });
}

export async function getLearnerManagementSummary() {
  const [total, active, withAccounts, awaitingPayment] = await Promise.all([
    prisma.learnerProfile.count(),
    prisma.learnerProfile.count({ where: { status: "ACTIVE" } }),
    prisma.learnerProfile.count({ where: { userId: { not: null } } }),
    prisma.application.count({ where: { learnerProfileId: { not: null }, paymentStatus: { in: ["DUE", "PROOF_SUBMITTED"] } } }),
  ]);
  return { total, active, withAccounts, awaitingPayment };
}

export async function getLearnerManagementOptions() {
  const [programs, courses, cohorts] = await Promise.all([
    prisma.catalogItem.findMany({ where: { category: "Programs", status: "PUBLISHED" }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
    prisma.course.findMany({ where: { status: "PUBLISHED", catalogItem: { category: "Courses" } }, orderBy: { title: "asc" }, select: { id: true, title: true, programCourses: { select: { programId: true } } } }),
    prisma.cohort.findMany({ where: { status: { in: ["PLANNED", "ACTIVE"] } }, orderBy: { name: "asc" }, select: { id: true, name: true, programId: true, courseId: true } }),
  ]);
  return { programs, courses, cohorts };
}
