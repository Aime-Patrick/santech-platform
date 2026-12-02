import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { hasAnyPermission, hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/lib/services/audit-service";

type RouteContext = { params: Promise<{ id: string }> };

const linkCourseSchema = z.object({ courseId: z.string().trim().min(1) });

export async function GET(_request: Request, context: RouteContext) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasAnyPermission(actor, ["courses.create", "courses.update"])) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id: programId } = await context.params;
  const program = await prisma.catalogItem.findFirst({
    where: { id: programId, category: "Programs" },
    select: { id: true },
  });
  if (!program) return NextResponse.json({ error: "Program not found" }, { status: 404 });

  const [linked, available] = await Promise.all([
    prisma.catalogProgramCourse.findMany({
      where: { programId, course: { catalogItem: { category: "Courses" } } },
      orderBy: { sortOrder: "asc" },
      select: { sortOrder: true, course: { select: { id: true, title: true, slug: true, status: true, level: true, durationWeeks: true } } },
    }),
    prisma.course.findMany({
      where: { catalogItem: { category: "Courses" }, programCourses: { none: {} } },
      orderBy: { title: "asc" },
      select: { id: true, title: true, slug: true, status: true, level: true, durationWeeks: true },
    }),
  ]);

  return NextResponse.json({
    data: {
      linkedCourses: linked.map(({ course, sortOrder }) => ({ ...course, sortOrder })),
      availableCourses: available,
    },
  });
}

export async function POST(request: Request, context: RouteContext) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "courses.update")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id: programId } = await context.params;
  const parsed = linkCourseSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Select a course to link." }, { status: 400 });

  const program = await prisma.catalogItem.findFirst({
    where: { id: programId, category: "Programs", status: { not: "ARCHIVED" } },
    select: { id: true, title: true },
  });
  if (!program) return NextResponse.json({ error: "Active program not found" }, { status: 404 });

  const course = await prisma.course.findUnique({
    where: { id: parsed.data.courseId },
    select: { id: true, title: true },
  });
  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });

  const existingLink = await prisma.catalogProgramCourse.findFirst({
    where: { courseId: course.id },
    select: { program: { select: { id: true, title: true } } },
  });
  if (existingLink) {
    if (existingLink.program.id === programId) {
      return NextResponse.json({ error: "This course is already in the program." }, { status: 409 });
    }
    return NextResponse.json({ error: `This course is already linked to ${existingLink.program.title}.` }, { status: 409 });
  }

  const lastLink = await prisma.catalogProgramCourse.findFirst({
    where: { programId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  const link = await prisma.catalogProgramCourse.create({
    data: { programId, courseId: course.id, sortOrder: (lastLink?.sortOrder ?? 0) + 1 },
  });

  await recordAuditLog({
    actorId: actor.id,
    action: "program.course.linked",
    entityType: "CatalogProgramCourse",
    entityId: `${programId}:${course.id}`,
    metadata: { programTitle: program.title, courseTitle: course.title },
  });

  return NextResponse.json({ data: { programId: link.programId, courseId: link.courseId } }, { status: 201 });
}
