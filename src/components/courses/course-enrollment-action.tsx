"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useApplyForEnrollment } from "@/features/courses/hooks/use-course-operations";

export function CourseEnrollmentAction({ courseId }: { courseId: string }) {
  const router = useRouter();
  const enrollment = useApplyForEnrollment(courseId);

  function submitEnrollment() {
    enrollment.mutate(undefined, {
      onSuccess: () => router.refresh(),
    });
  }

  return (
    <div className="grid gap-3">
      <Button type="button" className="w-full" disabled={enrollment.isPending} onClick={submitEnrollment}>
        {enrollment.isPending ? "Submitting request…" : enrollment.isSuccess ? "Request received" : "Request enrollment"}
      </Button>
      {enrollment.isSuccess ? (
        <p role="status" className="text-sm text-muted-foreground">
          {enrollment.data.message} Your request is pending the admissions team’s review.
        </p>
      ) : null}
      {enrollment.isError ? (
        <div role="alert" className="grid gap-2 text-sm text-destructive">
          <p>{enrollment.error.message}</p>
          <Button type="button" variant="outline" onClick={submitEnrollment} disabled={enrollment.isPending}>
            Try again
          </Button>
        </div>
      ) : null}
    </div>
  );
}
