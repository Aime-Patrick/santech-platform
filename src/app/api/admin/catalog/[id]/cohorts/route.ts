import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { hasAnyPermission, hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";

const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  startsAt: z.string().date().optional().or(z.literal("")),
  endsAt: z.string().date().optional().or(z.literal("")),
}).refine((input) => !input.startsAt || !input.endsAt || input.endsAt >= input.startsAt, {
  message: "The end date must be on or after the start date.",
  path: ["endsAt"],
});

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasAnyPermission(actor, ["courses.view", "cohorts.manage", "attendance.mark"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const program = await prisma.catalogItem.findFirst({ where: { id, category: "Programs" }, select: { id: true } });
  if (!program) return NextResponse.json({ error: "Program not found." }, { status: 404 });

  const cohorts = await prisma.cohort.findMany({
    where: { programId: id },
    orderBy: [{ startsAt: "desc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      status: true,
      startsAt: true,
      endsAt: true,
      _count: { select: { members: true, attendance: true } },
    },
  });
  return NextResponse.json({ data: cohorts });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "cohorts.manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const program = await prisma.catalogItem.findFirst({ where: { id, category: "Programs" }, select: { id: true, title: true } });
  if (!program) return NextResponse.json({ error: "Program not found." }, { status: 404 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Enter a valid cohort name and schedule." }, { status: 400 });

  const existing = await prisma.cohort.findFirst({ where: { programId: program.id, name: parsed.data.name }, select: { id: true } });
  if (existing) return NextResponse.json({ error: "A cohort with this name already exists in the program." }, { status: 409 });

  try {
    const cohort = await prisma.cohort.create({
      data: {
        programId: program.id,
        name: parsed.data.name,
        startsAt: parsed.data.startsAt ? new Date(`${parsed.data.startsAt}T00:00:00.000Z`) : null,
        endsAt: parsed.data.endsAt ? new Date(`${parsed.data.endsAt}T23:59:59.999Z`) : null,
      },
      select: { id: true, name: true, startsAt: true, endsAt: true, status: true },
    });
    await prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: "cohort.created",
        entityType: "Cohort",
        entityId: cohort.id,
        metadata: { programId: program.id, programTitle: program.title },
      },
    });
    return NextResponse.json({ data: cohort }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to create this program cohort." }, { status: 500 });
  }
}
