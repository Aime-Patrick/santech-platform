import { Skeleton } from "@/components/ui/skeleton";

export default function LearnersLoading() {
  return (
    <section className="grid gap-6" aria-busy="true" aria-label="Loading learner records">
      <div className="grid gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-28" />)}
      </div>
      <Skeleton className="h-96" />
    </section>
  );
}
