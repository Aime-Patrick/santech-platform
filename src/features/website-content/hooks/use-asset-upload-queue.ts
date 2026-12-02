"use client";

import * as React from "react";
import type { FileWithPreview } from "@/hooks/use-file-upload";
import { useUploadAsset } from "./use-website-content";

export type AssetUploadItem = {
  id: string;
  file: File;
  fingerprint: string;
  folder?: string;
  progress: number;
  status: "uploading" | "complete" | "error";
  error?: string;
};

const queuedFiles = new WeakSet<File>();
const recentFingerprints = new Map<string, number>();
const pendingFingerprints = new Set<string>();

export function useAssetUploadQueue() {
  const [items, setItems] = React.useState<AssetUploadItem[]>([]);
  const [duplicateNotice, setDuplicateNotice] = React.useState("");
  const uploadMutation = useUploadAsset();
  const mutateAsync = uploadMutation.mutateAsync;

  const sendFile = React.useCallback(async (item: AssetUploadItem) => {
    recentFingerprints.set(item.fingerprint, performance.now());
    pendingFingerprints.add(item.fingerprint);
    setItems((current) => current.map((entry) => entry.id === item.id
      ? { ...entry, status: "uploading", progress: 0, error: undefined }
      : entry));

    try {
      await mutateAsync({
        file: item.file,
        folder: item.folder,
        onProgress: ({ percent }) => {
          setItems((current) => current.map((entry) => entry.id === item.id
            ? { ...entry, progress: Math.min(percent, 99) }
            : entry));
        },
      });
      setItems((current) => current.map((entry) => entry.id === item.id
        ? { ...entry, status: "complete", progress: 100 }
        : entry));
      recentFingerprints.set(item.fingerprint, performance.now());
      pendingFingerprints.delete(item.fingerprint);
    } catch (error) {
      recentFingerprints.delete(item.fingerprint);
      pendingFingerprints.delete(item.fingerprint);
      setItems((current) => current.map((entry) => entry.id === item.id
        ? { ...entry, status: "error", error: error instanceof Error ? error.message : "Upload failed." }
        : entry));
    }
  }, [mutateAsync]);

  const addFiles = React.useCallback((files: FileWithPreview[], folder?: string) => {
    const now = performance.now();
    for (const [fingerprint, queuedAt] of recentFingerprints) {
      if (!pendingFingerprints.has(fingerprint) && now - queuedAt > 15_000) recentFingerprints.delete(fingerprint);
    }
    setDuplicateNotice("");
    let skippedDuplicate = false;
    const newItems = files.flatMap(({ id, file }) => {
      if (!(file instanceof File)) return [];
      const fingerprint = `${folder ?? ""}\u0000${file.name}\u0000${file.size}\u0000${file.lastModified}`;
      if (queuedFiles.has(file) || recentFingerprints.has(fingerprint)) {
        skippedDuplicate = true;
        return [];
      }
      queuedFiles.add(file);
      recentFingerprints.set(fingerprint, now);
      pendingFingerprints.add(fingerprint);
      return [{ id, file, fingerprint, folder, progress: 0, status: "uploading" as const }];
    });
    if (skippedDuplicate) setDuplicateNotice("Repeated file selection ignored; the file is already uploading or was just uploaded.");
    if (!newItems.length) return;
    setItems((current) => [...current, ...newItems]);
    newItems.forEach((item) => void sendFile(item));
  }, [sendFile]);

  const retry = React.useCallback((id: string) => {
    const item = items.find((entry) => entry.id === id);
    if (item) void sendFile(item);
  }, [items, sendFile]);

  const dismiss = React.useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const clearFinished = React.useCallback(() => {
    setItems((current) => current.filter((item) => item.status === "uploading"));
  }, []);

  return { items, addFiles, retry, dismiss, clearFinished, duplicateNotice };
}
