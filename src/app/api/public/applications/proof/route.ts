import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { findApplicationByPortalToken } from "@/lib/services/application-portal-service";
import { notifyApplicationReviewers } from "@/lib/services/notification-service";
import { sendApplicationStatusEmail } from "@/lib/email/application-email";
import { applicationPortalUrl } from "@/lib/services/application-portal-service";
import { APPLICATION_FILE_MAX_BYTES, APPLICATION_FILE_TYPES } from "@/lib/services/application-service";
import { uploadBufferToCloudinary } from "@/lib/storage/cloudinary";

export async function POST(request: Request) {
  const formData = await request.formData().catch(() => null);
  const parsedToken = z.string().min(32).max(128).safeParse(formData?.get("token"));
  const file = formData?.get("file");
  if (!parsedToken.success || !(file instanceof File)) {
    return NextResponse.json({ error: "Choose a proof-of-payment file and try again." }, { status: 400 });
  }
  if (!APPLICATION_FILE_TYPES.includes(file.type as (typeof APPLICATION_FILE_TYPES)[number])) {
    return NextResponse.json({ error: "Upload a PDF, JPG, PNG, DOC, or DOCX file." }, { status: 415 });
  }
  if (file.size < 1 || file.size > APPLICATION_FILE_MAX_BYTES) {
    return NextResponse.json({ error: "The file must be smaller than 10 MB." }, { status: 413 });
  }

  const application = await findApplicationByPortalToken(parsedToken.data);
  if (!application || application.feeAmount == null || application.feeAmount <= 0 || !["DUE", "REJECTED"].includes(application.paymentStatus) || !["SUBMITTED", "UNDER_REVIEW", "SHORTLISTED"].includes(application.status)) {
    return NextResponse.json({ error: "Proof of payment can no longer be added to this application." }, { status: 409 });
  }

  try {
    const asset = await uploadBufferToCloudinary({
      data: Buffer.from(await file.arrayBuffer()),
      fileName: file.name,
      mimeType: file.type,
      folder: "santech-platform/applications",
    });
    const { record, movedToReview } = await prisma.$transaction(async (tx) => {
      const uploaded = await tx.applicationFile.create({
        data: {
          applicationId: application.id,
          name: file.name,
          resourceType: asset.resource_type,
          mimeType: file.type,
          bytes: file.size,
          cloudinaryId: asset.public_id,
          secureUrl: asset.secure_url,
          category: "PAYMENT_PROOF",
        },
        select: { id: true, name: true, mimeType: true, bytes: true, category: true, createdAt: true },
      });
      const updated = await tx.application.update({
        where: { id: application.id },
        data: {
          paymentStatus: "PROOF_SUBMITTED",
          paymentReviewNote: null,
          ...(application.status === "SUBMITTED" ? { status: "UNDER_REVIEW" } : {}),
        },
        select: { status: true },
      });
      return { record: uploaded, movedToReview: application.status === "SUBMITTED" && updated.status === "UNDER_REVIEW" };
    });
    if (movedToReview) {
      try {
        await sendApplicationStatusEmail({
          to: application.applicant.email,
          firstName: application.applicant.firstName,
          courseTitle: application.course?.title ?? "your training application",
          status: "UNDER_REVIEW",
          nextStep: "Your proof of payment was received. The admissions team is reviewing your application.",
          portalUrl: applicationPortalUrl(parsedToken.data),
        });
      } catch (emailError) {
        console.error("[application-portal] Review update email failed:", emailError);
      }
    }
    await notifyApplicationReviewers({
      applicationId: application.id,
      applicantName: `${application.applicant.firstName} ${application.applicant.lastName}`.trim(),
      detail: application.course?.title ?? "training application",
      title: "Payment proof uploaded",
      message: `${application.applicant.firstName} ${application.applicant.lastName} uploaded proof of payment.`,
      type: "APPLICATION_PAYMENT_PROOF",
    });
    return NextResponse.json({ data: { ...record, uploadedAt: record.createdAt.toISOString() } }, { status: 201 });
  } catch (error) {
    console.error("[application-portal] Proof upload failed:", error);
    return NextResponse.json({ error: "The proof could not be uploaded. Please retry." }, { status: 502 });
  }
}
