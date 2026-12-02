"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";
import { ensureLearnerProfileForRecordId } from "@/lib/services/learner-service";
import { issueCertificateForEnrollment } from "@/lib/services/certificate-service";
import { slugify } from "@/lib/slugify";
import { sendApplicationSubmittedEmail } from "@/lib/email/application-email";
import { quoteApplicationFee } from "@/lib/services/application-service";
import { applicationPortalUrl, createApplicationPortalToken } from "@/lib/services/application-portal-service";
import { notifyApplicationReviewers } from "@/lib/services/notification-service";

const lessonSchema = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().max(500).optional(),
  content: z.string().trim().max(10000).optional(),
});

export async function updateCourseStatus(courseId: string, formData: FormData) {
  const actor = await requirePermission("courses.update");
  const status = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).parse(formData.get("status"));
  const course = await prisma.course.update({ where: { id: courseId }, data: { status } });
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "course.status.updated", entityType: "Course", entityId: course.id, metadata: { status } },
  });
  revalidatePath("/dashboard/courses");
  revalidatePath(`/dashboard/courses/${courseId}`);
}

export async function addLesson(courseId: string, formData: FormData) {
  const actor = await requirePermission("lessons.manage");
  const parsed = lessonSchema.safeParse({
    title: formData.get("title"),
    description: String(formData.get("description") ?? "").trim() || undefined,
    content: String(formData.get("content") ?? "").trim() || undefined,
  });
  if (!parsed.success) throw new Error("Enter a valid lesson title.");

  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true, slug: true } });
  if (!course) throw new Error("Course not found");
  const lastLesson = await prisma.lesson.findFirst({ where: { courseId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  const sortOrder = (lastLesson?.sortOrder ?? 0) + 1;
  const lesson = await prisma.lesson.create({
    data: { courseId, slug: `${slugify(parsed.data.title)}-${sortOrder}`, sortOrder, ...parsed.data },
  });
  await prisma.auditLog.create({ data: { actorId: actor.id, action: "lesson.created", entityType: "Lesson", entityId: lesson.id, metadata: { courseId } } });
  revalidatePath(`/dashboard/courses/${courseId}`);
}

export async function assignLearnerToCohort(cohortId: string, formData: FormData) {
  const actor = await requirePermission("cohorts.manage");
  const selectedLearnerId = z.string().min(1).parse(formData.get("learnerId"));
  const learnerId = await ensureLearnerProfileForRecordId(selectedLearnerId);
  const cohort = await prisma.cohort.findUnique({ where: { id: cohortId }, select: { id: true, courseId: true, programId: true } });
  if (!cohort) throw new Error("Cohort not found");
  const enrollment = await prisma.enrollment.findFirst({
    where: {
      learnerId,
      status: { notIn: ["REJECTED", "WITHDRAWN"] },
      ...(cohort.programId
        ? { course: { programCourses: { some: { programId: cohort.programId } } } }
        : { courseId: cohort.courseId ?? undefined }),
    },
    select: { id: true, courseId: true, applicationId: true, cohortId: true },
  });
  if (!enrollment) throw new Error("The learner must be enrolled in a course in this program first.");

  await prisma.$transaction(async (tx) => {
    await tx.cohortMember.upsert({ where: { cohortId_learnerId: { cohortId, learnerId } }, update: {}, create: { cohortId, learnerId } });
    if (enrollment.cohortId && enrollment.cohortId !== cohortId) {
      await tx.cohortMember.deleteMany({ where: { cohortId: enrollment.cohortId, learnerId } });
    }
    await tx.enrollment.update({ where: { id: enrollment.id }, data: { cohortId } });
    if (enrollment.applicationId) await tx.application.update({ where: { id: enrollment.applicationId }, data: { cohortId } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "cohort.member.assigned", entityType: "Cohort", entityId: cohortId, metadata: { learnerId, enrollmentId: enrollment.id } } });
  });
  revalidatePath("/dashboard/cohorts");
  if (cohort.programId) revalidatePath(`/dashboard/programs`);
  if (cohort.courseId) revalidatePath(`/dashboard/courses/${cohort.courseId}`);
}

export async function assignInstructorToCourse(courseId: string, formData: FormData) {
  const actor = await requirePermission("courses.update");
  const instructorId = z.string().min(1).parse(formData.get("instructorId"));
  const instructor = await prisma.user.findFirst({ where: { id: instructorId, status: "ACTIVE", roles: { some: { role: { key: "instructor", isActive: true } } } }, select: { id: true } });
  if (!instructor) throw new Error("Select an active instructor account.");
  await prisma.courseInstructor.upsert({ where: { courseId_instructorId: { courseId, instructorId } }, update: {}, create: { courseId, instructorId } });
  await prisma.auditLog.create({ data: { actorId: actor.id, action: "course.instructor.assigned", entityType: "Course", entityId: courseId, metadata: { instructorId } } });
  revalidatePath(`/dashboard/courses/${courseId}`);
  revalidatePath("/dashboard/cohorts");
}

export async function applyForEnrollment(courseId: string) {
  const actor = await requirePermission("enrollments.apply");
  const learnerId = await ensureLearnerProfileForRecordId(actor.id);
  const course = await prisma.course.findFirst({ where: { id: courseId, status: "PUBLISHED", catalogItem: { category: "Courses" } }, select: { id: true, title: true } });
  if (!course) throw new Error("This course is not open for enrollment.");
  const [existingEnrollment, existingApplication] = await Promise.all([
    prisma.enrollment.findFirst({ where: { courseId, learnerId, status: { notIn: ["REJECTED", "WITHDRAWN"] } }, select: { id: true } }),
    prisma.application.findFirst({ where: { courseId, applicantId: actor.id, status: { notIn: ["REJECTED", "WITHDRAWN"] } }, select: { id: true } }),
  ]);
  if (existingEnrollment || existingApplication) throw new Error("You already have an active application for this course. Check My applications for its status.");

  const fee = await quoteApplicationFee([courseId]);
  const portalToken = createApplicationPortalToken();
  const application = await prisma.application.create({
    data: {
      applicantId: actor.id,
      learnerProfileId: learnerId,
      type: "TRAINING",
      courseId,
      status: "SUBMITTED",
      submittedAt: new Date(),
      coverLetter: "Learner dashboard course application",
      feeAmount: fee.amount,
      feeCurrency: fee.currency,
      paymentStatus: fee.amount > 0 ? "DUE" : "NOT_REQUIRED",
      portalTokenHash: portalToken.tokenHash,
      portalTokenIssuedAt: portalToken.issuedAt,
      portalTokenExpiresAt: portalToken.expiresAt,
    },
    select: { id: true, status: true, paymentStatus: true },
  });
  await prisma.auditLog.create({ data: { actorId: actor.id, action: "application.created", entityType: "Application", entityId: application.id, metadata: { courseId, feeAmount: fee.amount, feeCurrency: fee.currency } } });
  await notifyApplicationReviewers({ applicationId: application.id, applicantName: `${actor.firstName} ${actor.lastName}`.trim(), detail: course.title });
  let emailSent = true;
  try {
    await sendApplicationSubmittedEmail({ to: actor.email, firstName: actor.firstName, courseTitle: course.title, portalUrl: applicationPortalUrl(portalToken.token), feeAmount: fee.amount, feeCurrency: fee.currency });
  } catch (error) {
    emailSent = false;
    console.error("[course-enrollment] Application email failed:", error);
  }
  revalidatePath(`/dashboard/courses/${courseId}`);
  revalidatePath("/dashboard/application-review");
  revalidatePath("/dashboard/applications");
  revalidatePath("/dashboard/enrollments");
  return {
    message: emailSent
      ? `Your application for ${course.title} has been received.${fee.amount > 0 ? " Payment instructions are in your email and application portal." : " No payment is required."}`
      : `Your application for ${course.title} has been received, but we could not send the confirmation email.`,
    application: { id: application.id, status: application.status, paymentStatus: application.paymentStatus },
  };
}

export async function markLessonComplete(lessonId: string) {
  const actor = await requirePermission("enrollments.apply");
  const learnerId = await ensureLearnerProfileForRecordId(actor.id);
  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId }, select: { id: true, courseId: true } });
  if (!lesson) throw new Error("Lesson not found");
  const enrollment = await prisma.enrollment.findFirst({ where: { learnerId, courseId: lesson.courseId, status: { in: ["APPROVED", "ACTIVE", "COMPLETED"] } }, select: { id: true } });
  if (!enrollment) throw new Error("Your enrollment must be approved before completing lessons.");

  await prisma.lessonProgress.upsert({ where: { learnerId_lessonId: { learnerId, lessonId } }, update: { completedAt: new Date() }, create: { learnerId, lessonId, completedAt: new Date() } });
  const [lessonCount, completedLessonCount] = await Promise.all([
    prisma.lesson.count({ where: { courseId: lesson.courseId, status: "PUBLISHED" } }),
    prisma.lessonProgress.count({ where: { learnerId, completedAt: { not: null }, lesson: { courseId: lesson.courseId, status: "PUBLISHED" } } }),
  ]);
  if (lessonCount > 0 && completedLessonCount >= lessonCount) {
    const completedEnrollment = await prisma.enrollment.update({ where: { id: enrollment.id }, data: { status: "COMPLETED", completedAt: new Date() }, select: { id: true } });
    await issueCertificateForEnrollment(completedEnrollment.id);
    revalidatePath("/dashboard/certificates");
  }
  await prisma.auditLog.create({ data: { actorId: actor.id, action: "lesson.completed", entityType: "Lesson", entityId: lessonId, metadata: { courseId: lesson.courseId } } });
  revalidatePath(`/dashboard/courses/${lesson.courseId}`);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/enrollments");
}



