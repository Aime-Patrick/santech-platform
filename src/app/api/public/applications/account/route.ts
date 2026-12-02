import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db/prisma";
import { hashInvitationToken } from "@/lib/services/invitation-service";

const setupSchema = z.object({ token: z.string().min(32).max(128), password: z.string().min(8).max(128) });

export async function POST(request: Request) {
  const parsed = setupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a password of at least 8 characters." }, { status: 400 });

  const tokenHash = hashInvitationToken(parsed.data.token);
  const application = await prisma.application.findUnique({
    where: { portalTokenHash: tokenHash },
    include: { applicant: { select: { id: true, passwordHash: true } } },
  });
  const now = new Date();
  if (!application || application.status !== "ACCEPTED" || !application.portalTokenExpiresAt || application.portalTokenExpiresAt <= now) {
    return NextResponse.json({ error: "Account setup is available after your application is accepted." }, { status: 403 });
  }
  if (application.accountSetupAt || application.applicant.passwordHash) {
    return NextResponse.json({ error: "An account already exists for this application. Sign in instead." }, { status: 409 });
  }

  const learnerRole = await prisma.role.findUnique({ where: { key: "learner" }, select: { id: true } });
  if (!learnerRole) return NextResponse.json({ error: "Learner account setup is not configured yet." }, { status: 503 });

  const passwordHash = await hashPassword(parsed.data.password);
  try {
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.application.updateMany({
        where: { id: application.id, portalTokenHash: tokenHash, portalTokenExpiresAt: { gt: now }, status: "ACCEPTED", accountSetupAt: null },
        data: { accountSetupAt: now },
      });
      if (claimed.count !== 1) throw new Error("APPLICATION_SETUP_ALREADY_USED");

      const activated = await tx.user.updateMany({
        where: { id: application.applicantId, passwordHash: null, status: "INVITED" },
        data: { passwordHash, status: "ACTIVE" },
      });
      if (activated.count !== 1) throw new Error("APPLICATION_ACCOUNT_ALREADY_ACTIVE");
      await tx.userRole.createMany({ data: [{ userId: application.applicantId, roleId: learnerRole.id }], skipDuplicates: true });
      await tx.auditLog.create({ data: { actorId: application.applicantId, action: "application.account_setup.completed", entityType: "Application", entityId: application.id } });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "APPLICATION_SETUP_ALREADY_USED") {
      return NextResponse.json({ error: "Account setup has already been completed. Sign in instead." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "APPLICATION_ACCOUNT_ALREADY_ACTIVE") {
      return NextResponse.json({ error: "An account is already active for this application. Sign in instead." }, { status: 409 });
    }
    throw error;
  }

  return NextResponse.json({ ok: true, loginUrl: `${process.env.APP_URL?.replace(/\/$/, "") || "http://localhost:3000"}/login` });
}
