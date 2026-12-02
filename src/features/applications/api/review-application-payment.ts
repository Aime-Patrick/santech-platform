export type ApplicationPaymentReviewInput = {
  applicationId: string;
  status: "VERIFIED" | "REJECTED";
  note?: string;
};

export async function reviewApplicationPayment(input: ApplicationPaymentReviewInput) {
  const response = await fetch(`/api/admin/applications/${encodeURIComponent(input.applicationId)}/payment`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: input.status, note: input.note }),
  });
  const body = await response.json().catch(() => null) as { data?: unknown; error?: string } | null;
  if (!response.ok) throw new Error(body?.error ?? "Payment status could not be updated.");
  return body;
}
