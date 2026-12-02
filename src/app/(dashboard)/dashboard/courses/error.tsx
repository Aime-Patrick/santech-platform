"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CoursesError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-12 text-center">
      <AlertCircle className="size-8 text-destructive" aria-hidden="true" />
      <div className="grid gap-1">
        <h2 className="font-semibold">Courses could not be loaded</h2>
        <p className="text-sm text-muted-foreground">Please try again. Your learning data has not been changed.</p>
      </div>
      <Button variant="outline" onClick={reset}>Retry</Button>
    </div>
  );
}
