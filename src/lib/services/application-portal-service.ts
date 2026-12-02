import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { hashInvitationToken } from "@/lib/services/invitation-service";

export const APPLICATION_PORTAL_TOKEN_TTL_DAYS = 30;

export function createApplicationPortalToken() {
  const token = randomBytes(32).toString("base64url");
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + APPLICATION_PORTAL_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  return { token, tokenHash: hashInvitationToken(token), issuedAt, expiresAt };
}

export function findApplicationByPortalToken(token: string) {
  return prisma.application.findFirst({
    where: {
      portalTokenHash: hashInvitationToken(token),
      portalTokenExpiresAt: { gt: new Date() },
    },
    include: {
      applicant: { select: { email: true, firstName: true, lastName: true, passwordHash: true } },
      course: { select: { title: true } },
      files: { select: { id: true, name: true, mimeType: true, bytes: true, category: true, createdAt: true } },
    },
  });
}

export function applicationPortalUrl(token: string) {
  const appUrl = process.env.APP_URL?.replace(/\/$/, "") || "http://localhost:3000";
  return `${appUrl}/application-portal?token=${encodeURIComponent(token)}`;
}
