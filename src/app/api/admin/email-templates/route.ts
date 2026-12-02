import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";
import { listEmailTemplates } from "@/lib/email/email-template-service";
import { EMAIL_TEMPLATE_EVENTS } from "@/lib/email/email-template-types";

const templateSchema = z.object({
  event: z.enum(EMAIL_TEMPLATE_EVENTS.map(({ event }) => event) as [string, ...string[]]),
  name: z.string().trim().min(1).max(120),
  subject: z.string().trim().min(1).max(500),
  html: z.string().min(1).max(200_000),
  text: z.string().max(50_000),
  isEnabled: z.boolean(),
});

export async function GET() {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "email_templates.manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    return NextResponse.json(await listEmailTemplates());
  } catch (error) {
    console.error("Unable to load email templates.", error);
    return NextResponse.json({ error: "Email templates are unavailable. Apply the latest database migrations and retry." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "email_templates.manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = templateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid email template." }, { status: 400 });
  }

  const { event, ...content } = parsed.data;
  try {
    const data = await prisma.emailTemplate.upsert({
      where: { event },
      create: { event, ...content, updatedById: actor.id },
      update: { ...content, updatedById: actor.id },
    });
    return NextResponse.json({ data: { ...data, updatedAt: data.updatedAt.toISOString() } });
  } catch (error) {
    console.error("Unable to save email template.", error);
    return NextResponse.json({ error: "Could not save template. Check the database migration and retry." }, { status: 503 });
  }
}
