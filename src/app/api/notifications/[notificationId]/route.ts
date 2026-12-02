import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ notificationId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(user, "applications.review")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { notificationId } = await params;
  const result = await prisma.notification.updateMany({
    where: { id: notificationId, userId: user.id },
    data: { readAt: new Date() },
  });
  if (!result.count) return NextResponse.json({ error: "Notification not found" }, { status: 404 });

  return NextResponse.json({ ok: true });
}
