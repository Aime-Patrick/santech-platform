import type { EmailTemplateContent } from "../types";
import type { EmailTemplateResponse } from "../types";

async function request<T>(init?: RequestInit): Promise<T> {
  const response = await fetch("/api/admin/email-templates", {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const body = await response.json().catch(() => ({})) as { data?: unknown; error?: string; logoUrl?: string };
  if (!response.ok) throw new Error(body.error ?? "The email template request failed.");
  return body as T;
}

export function listEmailTemplates() {
  return request<EmailTemplateResponse>({ cache: "no-store" });
}

export function saveEmailTemplate(template: EmailTemplateContent) {
  return request<{ data: EmailTemplateContent }>({ method: "PUT", body: JSON.stringify(template) });
}
