export async function resendApplicationPortalLink(applicationId: string) {
  const response = await fetch(`/api/admin/applications/${encodeURIComponent(applicationId)}/resend-link`, {
    method: "POST",
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "The portal link could not be resent.");
  }

  return response.json() as Promise<{ data: { sent: true; expiresAt: string } }>;
}
