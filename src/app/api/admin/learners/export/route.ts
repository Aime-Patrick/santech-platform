import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hasAnyPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";
import { serializeCsv } from "@/lib/data-transfer";

export async function GET() {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasAnyPermission(actor, ["learners.view", "learners.manage"])) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const learners = await prisma.learnerProfile.findMany({
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    include: {
      account: { select: { status: true } },
      enrollments: {
        orderBy: { appliedAt: "desc" },
        take: 1,
        include: {
          course: { select: { title: true, programCourses: { select: { program: { select: { title: true } } } } } },
          cohort: { select: { name: true } },
        },
      },
      applications: { orderBy: { updatedAt: "desc" }, take: 1, select: { paymentStatus: true, feeAmount: true, feeCurrency: true } },
    },
  });

  const rows = [
    ["Learner ID", "First name", "Last name", "Email", "Phone", "Student ID / reference", "School / organization", "Learner status", "Program", "Course", "Cohort", "Payment status", "Fee amount", "Fee currency", "Account status"],
    ...learners.map((learner) => {
      const enrollment = learner.enrollments[0];
      const application = learner.applications[0];
      return [
        learner.id,
        learner.firstName,
        learner.lastName,
        learner.email,
        learner.phone,
        learner.externalRef,
        learner.schoolName,
        learner.status,
        enrollment?.course.programCourses.map((link) => link.program.title).join("; ") || "",
        enrollment?.course.title,
        enrollment?.cohort?.name,
        application?.paymentStatus,
        application?.feeAmount,
        application?.feeCurrency,
        learner.account?.status ?? "No account",
      ];
    }),
  ];
  const csv = serializeCsv(rows);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="santech-learners.csv"',
      "Cache-Control": "no-store",
    },
  });
}
