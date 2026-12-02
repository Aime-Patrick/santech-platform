export async function markNotificationRead(notificationId: string): Promise<void> {
  const response = await fetch(`/api/notifications/${encodeURIComponent(notificationId)}`, {
    method: "PATCH",
  });
  if (!response.ok) throw new Error("Could not update notification.");
}
