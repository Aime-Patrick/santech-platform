import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { quoteApplicationFee } from "@/lib/services/application-service";
import { sendApplicationSubmittedEmail } from "@/lib/email/application-email";
import { notifyApplicationReviewers } from "@/lib/services/notification-service";
import { applicationPortalUrl, createApplicationPortalToken } from "@/lib/services/application-portal-service";
import { resolveTrainingCourseSelection } from "@/lib/services/training-course-selection";

const inquirySchema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.email(),
  phone: z.string().trim().max(40).optional(),
  gender: z.string().trim().max(40).optional(),
  courses: z.string().trim().max(1000).optional(),
  other: z.string().trim().max(3000).optional(),
  schoolInstitution: z.string().trim().max(200).optional(),
  location: z.string().trim().max(160).optional(),
  nationality: z.string().trim().max(100).optional(),
  skillsTopics: z.string().trim().min(10).max(5000),
});

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": process.env.PUBLIC_SITE_URL ?? "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders() });
}

export async function POST(request: Request) {
  const parsed = inquirySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Complete the required training fields." }, { status: 400, headers: corsHeaders() });
  }

  const [firstName, ...rest] = parsed.data.name.split(/\s+/);
  const lastName = rest.join(" ") || firstName;
  const email = parsed.data.email.toLowerCase();
  const payload = parsed.data;
  const courseTitle = payload.courses?.trim() || "Training application";
  const title = `Training inquiry from ${firstName} ${lastName}`;
  const availableCourses = payload.courses?.trim()
    ? await prisma.course.findMany({
        where: { status: "PUBLISHED", catalogItem: { category: "Courses" } },
        select: { id: true, title: true },
      })
    : [];
  const selectedCourses = resolveTrainingCourseSelection(payload.courses, availableCourses);
  if (payload.courses?.trim() && selectedCourses.length === 0) {
    return NextResponse.json({ error: "The selected course is unavailable. Refresh the course page and submit again." }, { status: 400, headers: corsHeaders() });
  }
  const course = selectedCourses.length === 1 ? selectedCourses[0] : null;
  let fee: Awaited<ReturnType<typeof quoteApplicationFee>>;
  try {
    fee = await quoteApplicationFee(selectedCourses.map(({ id }) => id));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not calculate the application fee." }, { status: 409, headers: corsHeaders() });
  }
  const paymentStatus = fee.amount > 0 ? "DUE" : "NOT_REQUIRED";
  const portalToken = createApplicationPortalToken();

  const created = await prisma.$transaction(async (tx) => {
    const applicant = await tx.user.upsert({
      where: { email },
      update: {},
      create: { email, firstName, lastName, phone: payload.phone || null, status: "INVITED" },
      select: { id: true, firstName: true, lastName: true },
    });
    const linkedProfile = await tx.learnerProfile.findUnique({ where: { userId: applicant.id }, select: { id: true } });
    const importedProfile = linkedProfile ? null : await tx.learnerProfile.findFirst({
      where: { email: { equals: email, mode: "insensitive" }, userId: null },
      select: { id: true },
    });
    const learnerProfile = linkedProfile
      ? await tx.learnerProfile.update({
          where: { id: linkedProfile.id },
          data: { email, firstName: applicant.firstName, lastName: applicant.lastName, phone: payload.phone || null },
          select: { id: true },
        })
      : importedProfile
        ? await tx.learnerProfile.update({
            where: { id: importedProfile.id },
            data: { userId: applicant.id, email, firstName: applicant.firstName, lastName: applicant.lastName, phone: payload.phone || null, source: "ACCOUNT_LINKED" },
            select: { id: true },
          })
        : await tx.learnerProfile.create({
            data: { id: applicant.id, userId: applicant.id, email, firstName: applicant.firstName, lastName: applicant.lastName, phone: payload.phone || null, source: "APPLICATION" },
            select: { id: true },
          });
    await tx.cmsEntry.create({ data: { contentType: "training-inquiry", title, status: "NEW", payload } });
    const application = await tx.application.create({
      data: {
        applicantId: applicant.id,
        learnerProfileId: learnerProfile.id,
        type: "TRAINING",
        courseId: course?.id,
        status: "SUBMITTED",
        feeAmount: fee.amount,
        feeCurrency: fee.currency,
        paymentStatus,
        submittedAt: new Date(),
        coverLetter: JSON.stringify(payload),
      },
      select: { id: true },
    });
    await tx.application.update({
      where: { id: application.id },
      data: {
        portalTokenHash: portalToken.tokenHash,
        portalTokenIssuedAt: portalToken.issuedAt,
        portalTokenExpiresAt: portalToken.expiresAt,
      },
    });
    return { applicationId: application.id, applicant };
  });

  try {
    await notifyApplicationReviewers({ applicationId: created.applicationId, applicantName: `${firstName} ${lastName}`.trim(), detail: course?.title ?? courseTitle });
  } catch (error) {
    console.error("[training-inquiries] Reviewer notification failed:", error);
  }

  const portalUrl = applicationPortalUrl(portalToken.token);
  let emailSent = true;
  try {
  await sendApplicationSubmittedEmail({ to: email, firstName, courseTitle: course?.title ?? courseTitle, portalUrl, feeAmount: fee.amount, feeCurrency: fee.currency });
  } catch (error) {
    emailSent = false;
    console.error("[training-inquiries] Application email failed:", error);
  }

  return NextResponse.json({
    ok: true,
    emailSent,
    portalUrl,
    message: emailSent
      ? "Application received. Check your email for payment instructions and your secure application link."
      : "Application received. Save your secure link to upload proof of payment and track your status.",
  }, { status: 201, headers: corsHeaders() });
}
