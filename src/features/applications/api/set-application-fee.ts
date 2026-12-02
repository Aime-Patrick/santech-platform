export async function setApplicationFee(applicationId: string) {
  const response = await fetch(`/api/admin/applications/${encodeURIComponent(applicationId)}/fee`, { method: "POST" });
  const body = await response.json().catch(() => null) as { data?: unknown; error?: string } | null;
  if (!response.ok) throw new Error(body?.error ?? "The application fee could not be set.");
  return body;
}
