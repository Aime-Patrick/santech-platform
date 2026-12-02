import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";
import { createApplicationPortalToken } from "@/lib/services/application-portal-service";
import { recordAuditLog } from "@/lib/services/audit-service";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "applications.review")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const application = await prisma.application.findUnique({
    where: { id },
    select: { id: true, status: true, portalTokenHash: true },
  });
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (application.status === "DRAFT" || application.status === "WITHDRAWN") {
    return NextResponse.json({ error: "A portal link cannot be generated for this application status." }, { status: 409 });
  }

  const portalToken = createApplicationPortalToken();
  const claimed = await prisma.application.updateMany({
    where: {
      id: application.id,
      status: application.status,
      portalTokenHash: application.portalTokenHash,
    },
    data: {
      portalTokenHash: portalToken.tokenHash,
      portalTokenIssuedAt: portalToken.issuedAt,
      portalTokenExpiresAt: portalToken.expiresAt,
    },
  });
  if (claimed.count !== 1) {
    return NextResponse.json({ error: "This application changed. Refresh it and try again." }, { status: 409 });
  }

  await recordAuditLog({
    actorId: actor.id,
    action: "application.portal_link.refreshed",
    entityType: "Application",
    entityId: application.id,
    metadata: {
      status: application.status,
      expiresAt: portalToken.expiresAt.toISOString(),
    },
  });

  return NextResponse.json(
    { data: { token: portalToken.token, expiresAt: portalToken.expiresAt.toISOString() } },
    { headers: { "Cache-Control": "no-store, max-age=0", "Referrer-Policy": "no-referrer" } },
  );
}
