import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";
import { getLearnerRecordDetails } from "@/lib/services/learner-service";

const assignmentSchema = z.object({
  programId: z.string().min(1).optional(),
  courseId: z.string().min(1).optional(),
  cohortId: z.string().min(1).nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0);

export async function GET(_request: Request, { params }: { params: Promise<{ learnerId: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "learners.view") && !hasPermission(actor, "learners.manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { learnerId } = await params;
  const learner = await getLearnerRecordDetails(learnerId);
  if (!learner) return NextResponse.json({ error: "Learner record not found." }, { status: 404 });
  const canReviewPayments = hasPermission(actor, "applications.review");
  return NextResponse.json({
    learner: {
      ...learner,
      applications: learner.applications.map((application) => ({
        ...application,
        reviewNotes: canReviewPayments ? application.reviewNotes : null,
        paymentReviewNote: canReviewPayments ? application.paymentReviewNote : null,
        files: canReviewPayments ? application.files : [],
      })),
      attendanceRecords: hasPermission(actor, "attendance.view") ? learner.attendanceRecords : [],
      grades: hasPermission(actor, "grades.view") ? learner.grades : [],
      certificates: hasPermission(actor, "certificates.view") ? learner.certificates : [],
    },
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ learnerId: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  const parsed = assignmentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid program, course, or cohort assignment." }, { status: 400 });

  const input = parsed.data;
  const changesCourse = input.programId !== undefined || input.courseId !== undefined;
  const changesCohort = Object.prototype.hasOwnProperty.call(input, "cohortId");
  if (changesCourse && !hasPermission(actor, "learners.manage")) return NextResponse.json({ error: "You do not have permission to manage learner program and course placements." }, { status: 403 });
  if (changesCohort && !hasPermission(actor, "cohorts.manage")) return NextResponse.json({ error: "You do not have permission to manage cohort assignments." }, { status: 403 });

  const { learnerId } = await params;
  const learner = await prisma.learnerProfile.findUnique({
    where: { id: learnerId },
    select: {
      id: true,
      enrollments: { orderBy: { appliedAt: "desc" }, take: 1, select: { id: true, courseId: true, cohortId: true, applicationId: true } },
    },
  });
  if (!learner) return NextResponse.json({ error: "Learner record not found." }, { status: 404 });

  const currentEnrollment = learner.enrollments[0] ?? null;
  const courseId = input.courseId ?? currentEnrollment?.courseId;
  if (!courseId) return NextResponse.json({ error: "Choose a program and course before assigning this learner." }, { status: 400 });

  if (changesCourse) {
    if (!input.programId || !input.courseId) return NextResponse.json({ error: "Choose both a program and a course." }, { status: 400 });
    const programCourse = await prisma.catalogProgramCourse.findUnique({
      where: { programId_courseId: { programId: input.programId, courseId: input.courseId } },
      select: { program: { select: { status: true } }, course: { select: { status: true } } },
    });
    if (!programCourse || programCourse.program.status !== "PUBLISHED" || programCourse.course.status !== "PUBLISHED") {
      return NextResponse.json({ error: "Choose a published course that belongs to the selected program." }, { status: 400 });
    }
  }

  const cohortId = changesCohort ? input.cohortId ?? null : changesCourse && input.courseId !== currentEnrollment?.courseId ? null : currentEnrollment?.cohortId ?? null;
  if (cohortId) {
    const programId = input.programId ?? (await prisma.catalogProgramCourse.findFirst({ where: { courseId }, select: { programId: true } }))?.programId;
    const cohort = await prisma.cohort.findFirst({
      where: {
        id: cohortId,
        status: { in: ["PLANNED", "ACTIVE"] },
        ...(programId ? { OR: [{ programId }, { programId: null, courseId }] } : { courseId }),
      },
      select: { id: true },
    });
    if (!cohort) return NextResponse.json({ error: "Choose a planned or active cohort for this program." }, { status: 400 });
  }

  if (currentEnrollment?.applicationId && changesCourse && input.courseId !== currentEnrollment.courseId) {
    const application = await prisma.application.findUnique({
      where: { id: currentEnrollment.applicationId },
      select: { id: true, status: true, paymentStatus: true, files: { where: { category: "PAYMENT_PROOF" }, select: { id: true }, take: 1 } },
    });
    if (application && (["ACCEPTED", "REJECTED", "WITHDRAWN"].includes(application.status) || application.paymentStatus === "VERIFIED" || application.files.length > 0)) {
      return NextResponse.json({ error: "This application has a final decision or payment proof. Change its course from Application management instead." }, { status: 409 });
    }
  }

  await prisma.$transaction(async (tx) => {
    const enrollment = currentEnrollment
      ? await tx.enrollment.update({ where: { id: currentEnrollment.id }, data: { courseId, cohortId } })
      : await tx.enrollment.create({ data: { learnerId, courseId, cohortId, status: "ACTIVE", approvedAt: new Date(), notes: `Assigned by ${actor.firstName} ${actor.lastName}` } });

    if (currentEnrollment?.applicationId && changesCourse && input.courseId !== currentEnrollment.courseId) {
      await tx.application.update({
        where: { id: currentEnrollment.applicationId },
        data: { courseId, cohortId, feeAmount: null, paymentStatus: "UNCONFIRMED", paymentReviewNote: null },
      });
    } else if (currentEnrollment?.applicationId && changesCohort) {
      await tx.application.update({ where: { id: currentEnrollment.applicationId }, data: { cohortId } });
    }

    if (currentEnrollment?.cohortId && currentEnrollment.cohortId !== cohortId) {
      await tx.cohortMember.deleteMany({ where: { cohortId: currentEnrollment.cohortId, learnerId } });
    }
    if (cohortId) await tx.cohortMember.upsert({ where: { cohortId_learnerId: { cohortId, learnerId } }, update: {}, create: { cohortId, learnerId } });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "learner.placement.updated",
        entityType: "LearnerProfile",
        entityId: learnerId,
        metadata: { enrollmentId: enrollment.id, courseId, cohortId, programId: input.programId ?? null },
      },
    });
  });

  revalidatePath("/dashboard/learners");
  revalidatePath("/dashboard/cohorts");
  return NextResponse.json({ ok: true });
}
