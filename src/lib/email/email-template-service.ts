import { prisma } from "@/lib/db/prisma";
import { getPublicSiteSettings } from "@/lib/services/cms-content-service";
import { DEFAULT_EMAIL_TEMPLATES, getDefaultEmailTemplate } from "./email-template-defaults";
import { EMAIL_TEMPLATE_EVENTS, type EmailTemplateContent, type EmailTemplateEvent, type EmailTemplateListItem } from "./email-template-types";

export { EMAIL_TEMPLATE_EVENTS, type EmailTemplateContent, type EmailTemplateEvent, type EmailTemplateListItem } from "./email-template-types";

function isEmailTemplateEvent(value: string): value is EmailTemplateEvent {
  return EMAIL_TEMPLATE_EVENTS.some(({ event }) => event === value);
}

export async function getEmailLogoUrl() {
  try {
    const settings = await getPublicSiteSettings();
    return settings?.logo?.url ?? process.env.EMAIL_LOGO_URL ?? "";
  } catch {
    return process.env.EMAIL_LOGO_URL ?? "";
  }
}

export async function listEmailTemplates(): Promise<{ data: EmailTemplateListItem[]; logoUrl: string }> {
  await Promise.all(EMAIL_TEMPLATE_EVENTS.map(({ event }) => {
    const fallback = getDefaultEmailTemplate(event);
    return prisma.emailTemplate.upsert({
      where: { event },
      update: {},
      create: fallback,
    });
  }));

  const [records, logoUrl] = await Promise.all([
    prisma.emailTemplate.findMany({ orderBy: { name: "asc" } }),
    getEmailLogoUrl(),
  ]);
  const labels = new Map(EMAIL_TEMPLATE_EVENTS.map(({ event, label, trigger }) => [event, { label, trigger }]));
  return {
    data: records.flatMap((record) => {
      if (!isEmailTemplateEvent(record.event)) return [];
      const details = labels.get(record.event);
      return details ? [{ ...record, event: record.event, ...details, updatedAt: record.updatedAt.toISOString() }] : [];
    }),
    logoUrl,
  };
}

export async function renderEmailTemplate(event: EmailTemplateEvent, values: Record<string, string>) {
  let template: EmailTemplateContent = getDefaultEmailTemplate(event);
  try {
    const saved = await prisma.emailTemplate.findUnique({ where: { event } });
    if (saved) template = {
      event,
      name: saved.name,
      subject: saved.subject,
      html: saved.html,
      text: saved.text,
      isEnabled: saved.isEnabled,
    };
  } catch (error) {
    console.warn("Email template storage is unavailable; using the built-in template.", error);
  }
  if (!template.isEnabled) throw new Error(`The ${event.toLowerCase().replaceAll("_", " ")} email is disabled.`);

  const replacements: Record<string, string> = { ...values, logoUrl: await getEmailLogoUrl() };
  const interpolate = (source: string, escape: (value: string) => string) => source.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (match, key: string) =>
    key in replacements ? escape(replacements[key]) : match,
  );
  const htmlEscaped = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
  let html = interpolate(template.html, htmlEscaped);
  if (!replacements.logoUrl) html = html.replace(/<img\b[^>]*src="\s*"[^>]*>/gi, "");

  return {
    subject: interpolate(template.subject, (value) => value.replace(/[\r\n]/g, " ")),
    text: interpolate(template.text, (value) => value),
    html,
  };
}

export function defaultEmailTemplateValues(event: EmailTemplateEvent) {
  return DEFAULT_EMAIL_TEMPLATES[event];
}
