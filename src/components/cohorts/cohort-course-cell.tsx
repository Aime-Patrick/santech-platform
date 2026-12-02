import { BookOpenCheck } from "lucide-react";

interface CohortCourseCellProps {
  cohortName: string;
  programTitle: string;
}

export function CohortCourseCell({ cohortName, programTitle }: CohortCourseCellProps) {
  return (
    <div className="flex min-w-72 items-center gap-3">
      <span
        className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary"
      >
        <BookOpenCheck aria-hidden="true" className="size-4" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-sm font-semibold text-foreground">{cohortName}</span>
        <span className="truncate text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {programTitle}
        </span>
      </span>
    </div>
  );
}
