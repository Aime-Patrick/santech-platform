import { Skeleton } from "@/components/ui/skeleton";

export default function CoursesLoading() {
  return (
    <section className="space-y-6" aria-busy="true" aria-label="Loading courses">
      <div className="grid gap-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-5 w-80 max-w-full" />
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-3">
        {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-28" />)}
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,21rem),1fr))] gap-4">
        {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="aspect-[16/10]" />)}
      </div>
    </section>
  );
}
