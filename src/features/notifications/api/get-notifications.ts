import type { NotificationsResponse } from "../types";

export async function getNotifications(): Promise<NotificationsResponse> {
  const response = await fetch("/api/notifications", { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load notifications.");
  return response.json() as Promise<NotificationsResponse>;
}
