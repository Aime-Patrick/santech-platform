import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";

export async function POST(_request: Request, { params }: { params: Promise<{ learnerId: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "learners.manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { learnerId } = await params;
  const learner = await prisma.learnerProfile.findUnique({ where: { id: learnerId }, select: { id: true, email: true, userId: true } });
  if (!learner) return NextResponse.json({ error: "Learner record not found." }, { status: 404 });
  if (learner.userId) return NextResponse.json({ error: "This learner already has a linked account." }, { status: 409 });
  if (!learner.email) return NextResponse.json({ error: "Add an email to the learner record before linking an account." }, { status: 400 });

  const account = await prisma.user.findFirst({ where: { email: { equals: learner.email.trim(), mode: "insensitive" } }, select: { id: true, email: true } });
  if (!account) return NextResponse.json({ error: "No platform account matches this learner email." }, { status: 404 });
  const existingProfile = await prisma.learnerProfile.findUnique({ where: { userId: account.id }, select: { id: true } });
  if (existingProfile) return NextResponse.json({ error: "This account is already linked to another learner record." }, { status: 409 });
  const learnerRole = await prisma.role.findUnique({ where: { key: "learner" }, select: { id: true } });
  if (!learnerRole) return NextResponse.json({ error: "The learner role is not configured." }, { status: 503 });

  await prisma.$transaction([
    prisma.learnerProfile.update({ where: { id: learner.id }, data: { userId: account.id, source: "ACCOUNT_LINKED" } }),
    prisma.userRole.createMany({ data: [{ userId: account.id, roleId: learnerRole.id }], skipDuplicates: true }),
    prisma.auditLog.create({ data: { actorId: actor.id, action: "learner.account.linked", entityType: "LearnerProfile", entityId: learner.id, metadata: { userId: account.id, email: account.email } } }),
  ]);
  return NextResponse.json({ ok: true });
}
