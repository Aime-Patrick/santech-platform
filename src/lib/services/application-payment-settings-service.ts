import { prisma } from "@/lib/db/prisma";

export type ApplicationPaymentMethod = { name: string; instructions: string };

const DEFAULT_SETTINGS = { instructions: "", paymentMethods: [] as ApplicationPaymentMethod[] };

function normalizePaymentMethods(value: unknown): ApplicationPaymentMethod[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const method = item as Record<string, unknown>;
    if (typeof method.name !== "string" || typeof method.instructions !== "string") return [];
    return [{ name: method.name, instructions: method.instructions }];
  });
}

export async function getApplicationPaymentSettings() {
  const settings = await prisma.applicationPaymentSettings.findUnique({ where: { id: "default" } });
  if (!settings) return DEFAULT_SETTINGS;
  return {
    instructions: settings.instructions,
    paymentMethods: normalizePaymentMethods(settings.paymentMethods),
  };
}
