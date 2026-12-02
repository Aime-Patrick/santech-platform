import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/lib/services/audit-service";
import { applicationPortalUrl, createApplicationPortalToken } from "@/lib/services/application-portal-service";
import { sendApplicationStatusEmail } from "@/lib/email/application-email";

type RouteContext = { params: Promise<{ id: string }> };

const paymentReviewSchema = z.object({
  status: z.enum(["VERIFIED", "REJECTED"]),
  note: z.string().trim().max(1000).optional(),
});

export async function PATCH(request: Request, context: RouteContext) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "applications.review")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = paymentReviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid payment decision." }, { status: 400 });
  const { id } = await context.params;
  const application = await prisma.application.findUnique({
    where: { id },
    select: {
      id: true,
      feeAmount: true,
      paymentStatus: true,
      portalTokenHash: true,
      portalTokenIssuedAt: true,
      portalTokenExpiresAt: true,
      applicant: { select: { email: true, firstName: true } },
      course: { select: { title: true } },
      files: { where: { category: "PAYMENT_PROOF" }, select: { id: true }, take: 1 },
    },
  });
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (application.feeAmount == null) return NextResponse.json({ error: "Set the fee snapshot from the program before verifying payment." }, { status: 409 });
  if (application.feeAmount <= 0) return NextResponse.json({ error: "This application has no fee to verify." }, { status: 409 });
  if (!application.files.length || application.paymentStatus !== "PROOF_SUBMITTED") {
    return NextResponse.json({ error: "The applicant must submit payment proof before it can be reviewed." }, { status: 409 });
  }

  const result = await prisma.application.update({
    where: { id },
    data: {
      paymentStatus: parsed.data.status,
      paymentReviewedAt: new Date(),
      paymentReviewedById: actor.id,
      paymentReviewNote: parsed.data.note || null,
    },
    select: { id: true, paymentStatus: true, paymentReviewedAt: true, paymentReviewNote: true },
  });
  await recordAuditLog({
    actorId: actor.id,
    action: `application.payment.${parsed.data.status.toLowerCase()}`,
    entityType: "Application",
    entityId: id,
    metadata: { status: parsed.data.status, note: parsed.data.note ?? null },
  });
  const portalToken = createApplicationPortalToken();
  const tokenUpdated = await prisma.application.updateMany({
    where: { id, portalTokenHash: application.portalTokenHash },
    data: {
      portalTokenHash: portalToken.tokenHash,
      portalTokenIssuedAt: portalToken.issuedAt,
      portalTokenExpiresAt: portalToken.expiresAt,
    },
  });
  if (tokenUpdated.count === 1) {
    try {
      await sendApplicationStatusEmail({
        to: application.applicant.email,
        firstName: application.applicant.firstName,
        courseTitle: application.course?.title ?? "your training application",
        status: parsed.data.status === "VERIFIED" ? "PAYMENT_VERIFIED" : "PAYMENT_REJECTED",
        nextStep: parsed.data.status === "VERIFIED"
          ? "Your payment proof was verified. The admissions team will continue reviewing your application."
          : `Your payment proof could not be verified.${parsed.data.note ? ` ${parsed.data.note}` : " Please upload a clear, corrected receipt."}`,
        portalUrl: applicationPortalUrl(portalToken.token),
      });
    } catch (error) {
      console.error("[application-payment-review] Applicant email failed:", error);
      await prisma.application.updateMany({
        where: { id, portalTokenHash: portalToken.tokenHash },
        data: {
          portalTokenHash: application.portalTokenHash,
          portalTokenIssuedAt: application.portalTokenIssuedAt,
          portalTokenExpiresAt: application.portalTokenExpiresAt,
        },
      });
    }
  }
  return NextResponse.json({ data: { ...result, paymentReviewedAt: result.paymentReviewedAt?.toISOString() ?? null } });
}
