import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";
import { findApplicationByPortalToken } from "@/lib/services/application-portal-service";
import { createSignedCloudinaryDeliveryUrl } from "@/lib/storage/cloudinary";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ fileId: string }> };

const previewableTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);

function safeFileName(value: string) {
  return value.replace(/[\r\n"\\]/g, "_").slice(0, 180) || "application-file";
}

export async function GET(request: Request, context: RouteContext) {
  const { fileId } = await context.params;
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const download = url.searchParams.get("download") === "1";

  const file = await prisma.applicationFile.findUnique({
    where: { id: fileId },
    include: { application: { select: { id: true, applicantId: true } } },
  });
  if (!file) return NextResponse.json({ error: "File not found." }, { status: 404 });

  if (token) {
    const application = await findApplicationByPortalToken(token);
    if (!application || application.id !== file.applicationId) {
      return NextResponse.json({ error: "This file link is invalid or expired." }, { status: 404 });
    }
  } else {
    const actor = await getCurrentUser();
    if (!actor) return NextResponse.json({ error: "Sign in to view this file." }, { status: 401 });
    if (actor.id !== file.application.applicantId && !hasPermission(actor, "applications.review")) {
      return NextResponse.json({ error: "You do not have access to this file." }, { status: 403 });
    }
  }

  if (!download && !previewableTypes.has(file.mimeType)) {
    return NextResponse.json({ error: "This file type can be downloaded but not previewed." }, { status: 415 });
  }

  try {
    const signedUrl = createSignedCloudinaryDeliveryUrl(file.secureUrl, file.resourceType);
    const upstreamHeaders = new Headers();
    const range = request.headers.get("range");
    if (range) upstreamHeaders.set("range", range);
    const response = await fetch(signedUrl, {
      headers: upstreamHeaders,
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok || !response.body) {
      console.error("[application-files] Cloudinary delivery denied", {
        fileId,
        status: response.status,
        error: response.headers.get("x-cld-error"),
      });
      return NextResponse.json({ error: "Cloudinary denied access to this file. Check the asset delivery or ACL settings." }, { status: 502 });
    }

    const headers = new Headers({
      "Content-Type": file.mimeType,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeFileName(file.name)}"`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'self'; sandbox",
      "Accept-Ranges": "bytes",
      "Referrer-Policy": "no-referrer",
    });
    for (const header of ["content-length", "content-range"]) {
      const value = response.headers.get(header);
      if (value) headers.set(header, value);
    }

    return new Response(response.body, {
      status: response.status,
      headers,
    });
  } catch (error) {
    console.error("[application-files] Preview request failed", error);
    return NextResponse.json({ error: "The file could not be loaded. Please retry." }, { status: 502 });
  }
}
