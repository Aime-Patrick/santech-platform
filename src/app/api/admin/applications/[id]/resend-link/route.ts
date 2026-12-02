import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";
import { sendApplicationStatusEmail } from "@/lib/email/application-email";
import { applicationPortalUrl, createApplicationPortalToken } from "@/lib/services/application-portal-service";
import { recordAuditLog } from "@/lib/services/audit-service";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "applications.review")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const application = await prisma.application.findUnique({
    where: { id },
    include: {
      applicant: { select: { email: true, firstName: true, passwordHash: true } },
      course: { select: { title: true } },
    },
  });
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (application.status === "DRAFT" || application.status === "WITHDRAWN") {
    return NextResponse.json({ error: "A portal link cannot be sent for this application status." }, { status: 409 });
  }

  const portalToken = createApplicationPortalToken();
  const claimed = await prisma.application.updateMany({
    where: {
      id: application.id,
      status: application.status,
      portalTokenHash: application.portalTokenHash,
    },
    data: {
      portalTokenHash: portalToken.tokenHash,
      portalTokenIssuedAt: portalToken.issuedAt,
      portalTokenExpiresAt: portalToken.expiresAt,
    },
  });
  if (claimed.count !== 1) {
    return NextResponse.json({ error: "This application changed. Refresh it and try again." }, { status: 409 });
  }

  const nextStep = application.status === "ACCEPTED"
    ? application.applicant.passwordHash
      ? "Your application was accepted. Sign in to your learner account to continue."
      : "Your application was accepted. Use this secure link to set up your learner account."
    : application.status === "REJECTED"
      ? "Review your application portal for the latest status."
      : "Open your secure application portal to review payment instructions, upload proof of payment, and track your status.";

  try {
    await sendApplicationStatusEmail({
      to: application.applicant.email,
      firstName: application.applicant.firstName,
      courseTitle: application.course?.title ?? "your training application",
      status: application.status,
      nextStep,
      portalUrl: applicationPortalUrl(portalToken.token),
    });
  } catch (error) {
    console.error("[application-review] Portal link resend failed:", error);
    await prisma.application.updateMany({
      where: { id: application.id, portalTokenHash: portalToken.tokenHash },
      data: {
        portalTokenHash: application.portalTokenHash,
        portalTokenIssuedAt: application.portalTokenIssuedAt,
        portalTokenExpiresAt: application.portalTokenExpiresAt,
      },
    });
    return NextResponse.json({ error: "The email could not be sent. The previous link remains active." }, { status: 502 });
  }

  await recordAuditLog({
    actorId: actor.id,
    action: "application.portal_link.resent",
    entityType: "Application",
    entityId: application.id,
    metadata: {
      status: application.status,
      expiresAt: portalToken.expiresAt.toISOString(),
    },
  });

  return NextResponse.json({ data: { sent: true, expiresAt: portalToken.expiresAt.toISOString() } });
}
