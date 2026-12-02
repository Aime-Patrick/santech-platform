"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApplicationPaymentSettings, ApplicationPaymentSettingsResponse } from "../types";

const queryKey = ["application-payment-settings"];

async function requestSettings(method: "GET" | "PUT", settings?: ApplicationPaymentSettings) {
  const response = await fetch("/api/admin/application-payment-settings", {
    method,
    headers: { "Content-Type": "application/json" },
    ...(settings ? { body: JSON.stringify(settings) } : {}),
  });
  const body = await response.json().catch(() => ({})) as { error?: string; data?: ApplicationPaymentSettings };
  if (!response.ok) throw new Error(body.error ?? "Payment settings could not be loaded.");
  return body as ApplicationPaymentSettingsResponse;
}

export function useApplicationPaymentSettings() {
  return useQuery({ queryKey, queryFn: () => requestSettings("GET"), retry: false });
}

export function useSaveApplicationPaymentSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: ApplicationPaymentSettings) => requestSettings("PUT", settings),
    onSuccess: (response) => queryClient.setQueryData(queryKey, response),
  });
}
