import { redirect } from "next/navigation";
import { LearnerManagement } from "@/components/learners/learner-management";
import { requireCurrentUser } from "@/lib/auth/session";
import { hasAnyPermission, hasPermission } from "@/lib/authorization/permissions";
import { getLearnerManagementOptions, getLearnerManagementSummary, listLearnerRecords } from "@/lib/services/learner-service";

export default async function LearnersPage() {
  const actor = await requireCurrentUser();
  if (!hasAnyPermission(actor, ["learners.view", "learners.manage"])) {
    redirect("/dashboard");
  }
  const [learners, options, summary] = await Promise.all([
    listLearnerRecords(),
    getLearnerManagementOptions(),
    getLearnerManagementSummary(),
  ]);

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <LearnerManagement
        learners={learners}
        options={options}
        summary={summary}
        canManage={hasPermission(actor, "learners.manage")}
        canManageCohorts={hasPermission(actor, "cohorts.manage")}
        canReviewPayments={hasPermission(actor, "applications.review")}
        canViewAttendance={hasPermission(actor, "attendance.view")}
        canViewGrades={hasPermission(actor, "grades.view")}
        canViewCertificates={hasPermission(actor, "certificates.view")}
      />
    </section>
  );
}
