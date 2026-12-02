import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";
import { getApplicationPaymentSettings } from "@/lib/services/application-payment-settings-service";

const settingsSchema = z.object({
  instructions: z.string().trim().max(5000),
  paymentMethods: z.array(z.object({
    name: z.string().trim().min(1).max(100),
    instructions: z.string().trim().min(1).max(2000),
  })).max(10),
});

async function authorized() {
  const user = await getCurrentUser();
  if (!user) return { response: NextResponse.json({ error: "Unauthenticated" }, { status: 401 }) };
  if (!hasPermission(user, "applications.review")) return { response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { user };
}

export async function GET() {
  const access = await authorized();
  if ("response" in access) return access.response;
  return NextResponse.json({ data: await getApplicationPaymentSettings() });
}

export async function PUT(request: Request) {
  const access = await authorized();
  if ("response" in access) return access.response;
  const parsed = settingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Enter valid payment instructions." }, { status: 400 });

  const data = await prisma.applicationPaymentSettings.upsert({
    where: { id: "default" },
    create: { id: "default", ...parsed.data, updatedById: access.user.id },
    update: { ...parsed.data, updatedById: access.user.id },
  });
  return NextResponse.json({ data: { instructions: data.instructions, paymentMethods: data.paymentMethods } });
}
