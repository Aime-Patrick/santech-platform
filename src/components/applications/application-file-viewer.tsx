"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Download, Eye, FileText, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

type ApplicationFileViewerProps = {
  file: { id: string; name: string; mimeType: string; bytes: number; category?: string };
  portalToken?: string;
};

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ApplicationFileViewer({ file, portalToken }: ApplicationFileViewerProps) {
  const [open, setOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const isPreviewable = file.mimeType === "application/pdf" || file.mimeType === "image/jpeg" || file.mimeType === "image/png";
  const endpoint = `/api/application-files/${encodeURIComponent(file.id)}${portalToken ? `?token=${encodeURIComponent(portalToken)}` : ""}`;

  function retryPreview() {
    setLoading(true);
    setError(null);
    setPreviewUrl(null);
    setRetryCount((count) => count + 1);
  }

  useEffect(() => {
    if (!open || !isPreviewable) return;
    const controller = new AbortController();
    let objectUrl: string | null = null;
    void fetch(endpoint, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          const payload = await response.json().catch(() => null) as { error?: string } | null;
          throw new Error(payload?.error ?? "The file could not be loaded.");
        }
        return response.blob();
      })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "The file could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [endpoint, isPreviewable, open, retryCount]);

  return (
      <Dialog open={open} onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        setLoading(nextOpen && isPreviewable);
        setError(null);
        setPreviewUrl(null);
        if (nextOpen) setRetryCount(0);
      }}>
      <DialogTrigger render={<Button type="button" variant="outline" size="sm" />}>
        <Eye aria-hidden="true" /> View file
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="break-all">{file.name}</DialogTitle>
          <DialogDescription>
            {file.category === "PAYMENT_PROOF" ? "Payment proof" : "Supporting document"} · {formatBytes(file.bytes)}
          </DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 gap-3">
          <div className="flex min-h-64 items-center justify-center overflow-auto bg-muted/40 sm:min-h-[60vh]">
            {loading ? <div role="status" className="grid w-full max-w-sm gap-3 p-6"><Skeleton className="h-5 w-40" /><Skeleton className="h-48 w-full" /></div> : null}
            {!loading && error ? <div className="grid justify-items-center gap-3 p-6 text-center"><FileText className="size-8 text-muted-foreground" aria-hidden="true" /><p role="alert" className="max-w-md text-sm text-muted-foreground">{error}</p><Button type="button" variant="outline" size="sm" onClick={retryPreview}><RotateCcw aria-hidden="true" />Try again</Button></div> : null}
            {!loading && !error && !isPreviewable ? <div className="grid justify-items-center gap-2 p-6 text-center"><FileText className="size-8 text-muted-foreground" aria-hidden="true" /><p className="text-sm font-medium text-foreground">Preview isn’t available for this file type.</p><p className="text-sm text-muted-foreground">Download it to view the document.</p></div> : null}
            {!loading && !error && previewUrl && file.mimeType.startsWith("image/") ? <Image src={previewUrl} alt={file.name} width={1600} height={1200} unoptimized className="h-auto max-h-[60vh] w-auto max-w-full object-contain" /> : null}
            {!loading && !error && previewUrl && file.mimeType === "application/pdf" ? <iframe title={`Preview of ${file.name}`} src={previewUrl} className="h-[60vh] w-full border-0" /> : null}
          </div>
          <div className="flex justify-end">
            <Button nativeButton={false} render={<a href={`${endpoint}${portalToken ? "&" : "?"}download=1`} />} variant="outline" size="sm"><Download aria-hidden="true" />Download</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
