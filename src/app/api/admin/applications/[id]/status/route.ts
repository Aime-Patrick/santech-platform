import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/lib/services/audit-service";
import { applicationDecisionStatuses } from "@/features/applications/types";
import { sendApplicationStatusEmail } from "@/lib/email/application-email";
import { applicationPortalUrl, createApplicationPortalToken } from "@/lib/services/application-portal-service";
import { resolveTrainingCourseSelection } from "@/lib/services/training-course-selection";

type RouteContext = { params: Promise<{ id: string }> };

const updateStatusSchema = z.object({
  status: z.enum(applicationDecisionStatuses),
  reviewNotes: z.string().trim().max(5000).optional(),
});

export async function PATCH(request: Request, context: RouteContext) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "applications.review")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = updateStatusSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose a valid application decision." }, { status: 400 });
  }

  const { id } = await context.params;
  const reviewNotes = parsed.data.reviewNotes || null;

  try {
    const existing = await prisma.application.findUnique({
      where: { id },
      include: { applicant: { select: { email: true, firstName: true, passwordHash: true } }, course: { select: { id: true, title: true } } },
    });
    if (!existing) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    if (parsed.data.status === "ACCEPTED" && existing.type === "TRAINING" && existing.feeAmount == null) {
      return NextResponse.json({ error: "Set the fee snapshot from the program before accepting this applicant." }, { status: 409 });
    }
    if (parsed.data.status === "ACCEPTED" && existing.feeAmount != null && existing.feeAmount > 0 && existing.paymentStatus !== "VERIFIED") {
      return NextResponse.json({ error: "Verify the application payment before accepting this applicant." }, { status: 409 });
    }

    const selectedCourseNames: string = (() => {
      try {
        const payload = JSON.parse(existing.coverLetter ?? "") as { courses?: unknown };
        return typeof payload.courses === "string" ? payload.courses : "";
      } catch {
        return "";
      }
    })();

    const application = await prisma.$transaction(async (tx) => {
      const updatedApplication = await tx.application.update({
        where: { id },
        data: {
          status: parsed.data.status,
          reviewNotes,
          reviewedAt: new Date(),
          reviewedById: actor.id,
        },
        select: { id: true, applicantId: true, learnerProfileId: true, courseId: true, cohortId: true, status: true, reviewNotes: true, reviewedAt: true },
      });

      if (existing.type === "TRAINING" && updatedApplication.status === "ACCEPTED") {
        const courseOptions = selectedCourseNames
          ? await tx.course.findMany({ select: { id: true, title: true } })
          : [];
        const selectedCourses = resolveTrainingCourseSelection(selectedCourseNames, courseOptions);
        const courseIds = new Set<string>(selectedCourses.map((course) => course.id));
        if (updatedApplication.courseId) courseIds.add(updatedApplication.courseId);

        const acceptedAt = new Date();
        for (const courseId of courseIds) {
          const programLinks = await tx.catalogProgramCourse.findMany({ where: { courseId }, select: { programId: true } });
          const validCohort = updatedApplication.cohortId
            ? await tx.cohort.findFirst({
                where: {
                  id: updatedApplication.cohortId,
                  OR: [
                    ...(programLinks.length ? [{ programId: { in: programLinks.map((link) => link.programId) } }] : []),
                    { programId: null, courseId },
                  ],
                },
                select: { id: true },
              })
            : null;
          const linkedEnrollment = await tx.enrollment.findUnique({
            where: { applicationId_courseId: { applicationId: id, courseId } },
            select: { id: true, cohortId: true, approvedAt: true },
          });
          const currentEnrollment = await tx.enrollment.findFirst({
            where: { learnerId: updatedApplication.learnerProfileId ?? updatedApplication.applicantId, courseId, status: { notIn: ["REJECTED", "WITHDRAWN"] } },
            orderBy: { appliedAt: "desc" },
            select: { id: true, applicationId: true, cohortId: true, approvedAt: true },
          });

          if (linkedEnrollment) {
            await tx.enrollment.update({
              where: { id: linkedEnrollment.id },
              data: {
                status: "APPROVED",
                approvedAt: linkedEnrollment.approvedAt ?? acceptedAt,
                cohortId: validCohort?.id ?? linkedEnrollment.cohortId,
              },
            });
          } else if (currentEnrollment) {
            await tx.enrollment.update({
              where: { id: currentEnrollment.id },
              data: {
                status: "APPROVED",
                approvedAt: currentEnrollment.approvedAt ?? acceptedAt,
                cohortId: validCohort?.id ?? currentEnrollment.cohortId,
                applicationId: currentEnrollment.applicationId ?? id,
              },
            });
          } else {
            await tx.enrollment.upsert({
              where: { applicationId_courseId: { applicationId: id, courseId } },
              create: {
                applicationId: id,
                learnerId: updatedApplication.learnerProfileId ?? updatedApplication.applicantId,
                courseId,
                cohortId: validCohort?.id,
                status: "APPROVED",
                approvedAt: acceptedAt,
              },
              update: {
                cohortId: validCohort?.id,
                status: "APPROVED",
                approvedAt: acceptedAt,
              },
            });
          }
        }
      } else if (existing.status === "ACCEPTED" && updatedApplication.status !== "ACCEPTED") {
        const enrollmentStatus = updatedApplication.status === "REJECTED"
          ? "REJECTED"
          : updatedApplication.status === "WITHDRAWN"
            ? "WITHDRAWN"
            : "PENDING";
        await tx.enrollment.updateMany({
          where: { applicationId: id },
          data: { status: enrollmentStatus, approvedAt: null },
        });
      }

      return updatedApplication;
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "application.status.updated",
      entityType: "Application",
      entityId: application.id,
      metadata: { status: application.status, applicantId: application.applicantId },
    });

    if (existing.status !== application.status && application.status !== "WITHDRAWN") {
      const nextStep = application.status === "ACCEPTED"
        ? existing.applicant.passwordHash
          ? "Your application was accepted. Sign in to your learner account to continue."
          : "Your application was accepted. Use this secure link to set up your learner account."
        : application.status === "REJECTED"
          ? "Review your application portal for the latest status."
          : "Review your application portal for the latest status and any next steps.";
      const portalToken = createApplicationPortalToken();
      const claimed = await prisma.application.updateMany({
        where: {
          id: application.id,
          status: application.status,
          portalTokenHash: existing.portalTokenHash,
        },
        data: {
          portalTokenHash: portalToken.tokenHash,
          portalTokenIssuedAt: portalToken.issuedAt,
          portalTokenExpiresAt: portalToken.expiresAt,
        },
      });
      if (claimed.count === 1) {
        try {
          await sendApplicationStatusEmail({
            to: existing.applicant.email,
            firstName: existing.applicant.firstName,
            courseTitle: existing.course?.title ?? "your training application",
            status: application.status,
            nextStep,
            portalUrl: applicationPortalUrl(portalToken.token),
          });
        } catch (error) {
          console.error("[application-review] Applicant status email failed:", error);
          await prisma.application.updateMany({
            where: { id: application.id, portalTokenHash: portalToken.tokenHash },
            data: {
              portalTokenHash: existing.portalTokenHash,
              portalTokenIssuedAt: existing.portalTokenIssuedAt,
              portalTokenExpiresAt: existing.portalTokenExpiresAt,
            },
          });
        }
      } else {
        console.info("[application-review] Status email skipped because the application changed during token issuance.");
      }
    }

    return NextResponse.json({
      data: {
        id: application.id,
        status: application.status,
        reviewNotes: application.reviewNotes,
        reviewedAt: application.reviewedAt?.toISOString() ?? new Date().toISOString(),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }
    throw error;
  }
}
