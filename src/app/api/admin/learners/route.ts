import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { hasAnyPermission, hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";
import { getLearnerManagementOptions, listLearnerRecords } from "@/lib/services/learner-service";

const createSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  email: z.email().optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional(),
  schoolName: z.string().trim().max(160).optional(),
  externalRef: z.string().trim().max(100).optional(),
  courseId: z.string().min(1),
  programId: z.string().min(1),
  cohortId: z.string().optional(),
});

export async function GET() {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasAnyPermission(actor, ["learners.view", "learners.manage"])) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const [learners, options] = await Promise.all([listLearnerRecords(), getLearnerManagementOptions()]);
  return NextResponse.json({ learners, options });
}

export async function POST(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "learners.manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter the learner name and choose a program and course." }, { status: 400 });

  const input = parsed.data;
  const courseProgram = await prisma.catalogProgramCourse.findUnique({
    where: { programId_courseId: { programId: input.programId, courseId: input.courseId } },
    select: { course: { select: { id: true, title: true, status: true } }, program: { select: { id: true, title: true, status: true } } },
  });
  if (!courseProgram || courseProgram.course.status !== "PUBLISHED" || courseProgram.program.status !== "PUBLISHED") {
    return NextResponse.json({ error: "Choose a published course that belongs to the selected program." }, { status: 400 });
  }
  if (input.cohortId) {
    const cohort = await prisma.cohort.findFirst({ where: { id: input.cohortId, OR: [{ programId: input.programId }, { programId: null, courseId: input.courseId }] } });
    if (!cohort) return NextResponse.json({ error: "The chosen cohort does not belong to the selected program." }, { status: 400 });
  }

  const email = input.email?.trim().toLowerCase() || null;
  const existing = await prisma.learnerProfile.findFirst({
    where: { OR: [ ...(email ? [{ email }] : []), ...(input.externalRef ? [{ externalRef: input.externalRef }] : []) ] },
    select: { id: true },
  });
  if (existing) return NextResponse.json({ error: "A learner with this email or reference already exists." }, { status: 409 });

  const learner = await prisma.$transaction(async (tx) => {
    const profile = await tx.learnerProfile.create({
      data: { firstName: input.firstName, lastName: input.lastName, email, phone: input.phone || null, schoolName: input.schoolName || null, externalRef: input.externalRef || null, source: "MANUAL", createdById: actor.id },
    });
    const enrollment = await tx.enrollment.create({
      data: { learnerId: profile.id, courseId: input.courseId, cohortId: input.cohortId || null, status: "ACTIVE", approvedAt: new Date(), notes: `Added by ${actor.firstName} ${actor.lastName}` },
      select: { id: true },
    });
    if (input.cohortId) await tx.cohortMember.create({ data: { cohortId: input.cohortId, learnerId: profile.id } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "learner.created", entityType: "LearnerProfile", entityId: profile.id, metadata: { courseId: input.courseId, programId: input.programId, enrollmentId: enrollment.id } } });
    return profile;
  });
  return NextResponse.json({ learner }, { status: 201 });
}
