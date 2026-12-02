"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApplicationPortalResponse } from "../types";

const portalKey = (token: string) => ["application-portal", token] as const;

export class PortalResponseError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "PortalResponseError";
  }
}

async function readResponse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new PortalResponseError(body.error ?? "The request could not be completed.", response.status);
  return body as T;
}

export function useApplicationPortal(token: string) {
  return useQuery({
    queryKey: portalKey(token),
    queryFn: async () => {
      const response = await fetch(`/api/public/applications/portal?token=${encodeURIComponent(token)}`, { cache: "no-store" });
      return readResponse<ApplicationPortalResponse>(response);
    },
    enabled: token.length >= 32,
    retry: false,
  });
}

export function useUploadApplicationProof(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.set("token", token);
      formData.set("file", file);
      const response = await fetch("/api/public/applications/proof", { method: "POST", body: formData });
      return readResponse<{ data: unknown }>(response);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: portalKey(token) }),
  });
}

export function useCreateLearnerAccount(token: string) {
  return useMutation({
    mutationFn: async (password: string) => {
      const response = await fetch("/api/public/applications/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      return readResponse<{ ok: true; loginUrl: string }>(response);
    },
  });
}
