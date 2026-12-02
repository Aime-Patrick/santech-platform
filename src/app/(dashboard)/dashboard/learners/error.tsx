"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function LearnersError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-12 text-center">
      <AlertCircle className="size-8 text-destructive" aria-hidden="true" />
      <div className="grid gap-1">
        <h2 className="font-semibold">Learner records could not be loaded</h2>
        <p className="text-sm text-muted-foreground">Please try again. No learner data has been changed.</p>
      </div>
      <Button variant="outline" onClick={reset}>Retry</Button>
    </div>
  );
}
