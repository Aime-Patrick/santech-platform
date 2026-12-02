export async function refreshApplicationPortalLink(applicationId: string) {
  const response = await fetch(`/api/admin/applications/${encodeURIComponent(applicationId)}/refresh-link`, {
    method: "POST",
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "A fresh portal link could not be generated.");
  }

  return response.json() as Promise<{ data: { token: string; expiresAt: string } }>;
}
