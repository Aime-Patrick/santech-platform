"use client";

import { Check, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { AssetUploadItem } from "@/features/website-content/hooks/use-asset-upload-queue";

type AssetUploadProgressProps = {
  items: AssetUploadItem[];
  onRetry: (id: string) => void;
  onDismiss: (id: string) => void;
  onClearFinished?: () => void;
  notice?: string;
};

export function AssetUploadProgress({ items, onRetry, onDismiss, onClearFinished, notice }: AssetUploadProgressProps) {
  if (items.length === 0 && !notice) return null;

  const activeCount = items.filter((item) => item.status === "uploading").length;
  const completedCount = items.filter((item) => item.status === "complete").length;

  return (
    <section aria-label="File uploads" className="grid gap-3" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Uploads</h2>
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          {(activeCount > 0 || completedCount > 0) ? (
            <span role="status">
              {activeCount > 0 ? `${activeCount} uploading` : `${completedCount} uploaded`}
            </span>
          ) : null}
          {completedCount > 0 && onClearFinished ? (
            <Button type="button" size="sm" variant="ghost" onClick={onClearFinished}>
              Clear finished
            </Button>
          ) : null}
        </div>
      </div>
      {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : null}
      <ul className="grid gap-2">
        {items.map((item) => (
          <li key={item.id} className="grid min-w-0 gap-2 border-b pb-3 last:border-b-0 last:pb-0">
            <div className="flex min-w-0 items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium" title={item.file.name}>{item.file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {item.status === "uploading" ? item.progress >= 99 ? "Finishing upload…" : `Uploading · ${item.progress}%` : null}
                  {item.status === "complete" ? "Upload complete" : null}
                  {item.status === "error" ? <span role="alert">{item.error}</span> : null}
                </p>
              </div>
              {item.status === "complete" ? <Check className="size-4 shrink-0 text-primary" aria-label="Uploaded" /> : null}
              {item.status === "error" ? (
                <Button type="button" size="sm" variant="outline" onClick={() => onRetry(item.id)}>
                  <RefreshCw className="size-4" aria-hidden="true" /> Retry
                </Button>
              ) : null}
              {item.status !== "uploading" ? (
                <Button type="button" size="icon-sm" variant="ghost" aria-label={`Dismiss ${item.file.name}`} onClick={() => onDismiss(item.id)}>
                  <X className="size-4" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
            {item.status === "uploading" ? <Progress value={item.progress} aria-label={`Uploading ${item.file.name}`} /> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
