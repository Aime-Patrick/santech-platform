import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/lib/services/audit-service";
import { quoteApplicationFee } from "@/lib/services/application-service";
import { resolveTrainingCourseSelection } from "@/lib/services/training-course-selection";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "applications.review")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await context.params;
  const application = await prisma.application.findUnique({
    where: { id },
    select: {
      id: true,
      type: true,
      courseId: true,
      coverLetter: true,
      feeAmount: true,
      paymentStatus: true,
      files: { where: { category: "PAYMENT_PROOF" }, select: { id: true }, take: 1 },
    },
  });
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (application.feeAmount != null || !["UNCONFIRMED", "PROOF_SUBMITTED"].includes(application.paymentStatus)) {
    return NextResponse.json({ error: "This application already has a fee snapshot." }, { status: 409 });
  }

  let courseIds = application.courseId ? [application.courseId] : [];
  if (application.type === "TRAINING" && !courseIds.length) {
    let selectedCourseNames = "";
    try {
      const payload = JSON.parse(application.coverLetter ?? "") as { courses?: unknown };
      selectedCourseNames = typeof payload.courses === "string" ? payload.courses : "";
    } catch {
      selectedCourseNames = "";
    }
    if (selectedCourseNames.trim()) {
      const courseOptions = await prisma.course.findMany({ select: { id: true, title: true } });
      const selected = resolveTrainingCourseSelection(selectedCourseNames, courseOptions);
      if (!selected.length) return NextResponse.json({ error: "The course could not be matched. Confirm the program and fee manually before reviewing payment." }, { status: 409 });
      courseIds = selected.map(({ id: courseId }) => courseId);
    }
  }

  let fee: { amount: number; currency: string };
  try {
    fee = application.type === "TRAINING" ? await quoteApplicationFee(courseIds) : { amount: 0, currency: "RWF" };
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The current fee could not be calculated." }, { status: 409 });
  }
  const paymentStatus = fee.amount > 0
    ? application.files.length ? "PROOF_SUBMITTED" : "DUE"
    : "NOT_REQUIRED";
  const updated = await prisma.application.update({
    where: { id },
    data: {
      feeAmount: fee.amount,
      feeCurrency: fee.currency,
      paymentStatus,
      paymentReviewNote: null,
    },
    select: { id: true, feeAmount: true, feeCurrency: true, paymentStatus: true },
  });
  await recordAuditLog({
    actorId: actor.id,
    action: "application.payment.fee_snapshot_set",
    entityType: "Application",
    entityId: id,
    metadata: { amount: fee.amount, currency: fee.currency, paymentStatus },
  });
  return NextResponse.json({ data: updated });
}
