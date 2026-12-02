import { NextResponse } from "next/server";
import { z } from "zod";
import { getApplicationPaymentSettings } from "@/lib/services/application-payment-settings-service";
import { findApplicationByPortalToken } from "@/lib/services/application-portal-service";

const tokenSchema = z.string().min(32).max(128);

export async function GET(request: Request) {
  const token = tokenSchema.safeParse(new URL(request.url).searchParams.get("token")?.trim());
  if (!token.success) return NextResponse.json({ error: "This application link is invalid." }, { status: 400 });

  const application = await findApplicationByPortalToken(token.data);
  if (!application || application.status === "DRAFT" || application.status === "WITHDRAWN") {
    return NextResponse.json({ error: "This application link is invalid or no longer active." }, { status: 404 });
  }

  const paymentSettings = await getApplicationPaymentSettings();
  let payload: Record<string, unknown> = {};
  try {
    const value = JSON.parse(application.coverLetter ?? "{}") as unknown;
    if (value && typeof value === "object" && !Array.isArray(value)) payload = value as Record<string, unknown>;
  } catch { /* Older applications may store free-text cover letters. */ }
  return NextResponse.json({
    data: {
      id: application.id,
      applicantName: `${application.applicant.firstName} ${application.applicant.lastName}`.trim(),
      email: application.applicant.email,
      courseTitle: application.course?.title ?? (typeof payload.courses === "string" ? payload.courses : "Training application"),
      status: application.status,
      feeAmount: application.feeAmount,
      feeCurrency: application.feeCurrency,
      paymentStatus: application.paymentStatus,
      paymentReviewNote: application.paymentReviewNote,
      submittedAt: application.submittedAt?.toISOString() ?? application.createdAt.toISOString(),
      files: application.files.map((file) => ({ id: file.id, name: file.name, mimeType: file.mimeType, bytes: file.bytes, category: file.category, uploadedAt: file.createdAt.toISOString() })),
      canUploadProof: application.feeAmount != null && application.feeAmount > 0 && ["DUE", "REJECTED"].includes(application.paymentStatus) && ["SUBMITTED", "UNDER_REVIEW", "SHORTLISTED"].includes(application.status),
      canCreateAccount: application.status === "ACCEPTED" && !application.applicant.passwordHash,
      accountCreated: Boolean(application.accountSetupAt || application.applicant.passwordHash),
      payment: paymentSettings,
    },
  }, { headers: { "Cache-Control": "no-store, max-age=0", "Referrer-Policy": "no-referrer" } });
}
