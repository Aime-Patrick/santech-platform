export type { EmailTemplateContent, EmailTemplateEvent, EmailTemplateListItem } from "@/lib/email/email-template-types";

export type EmailTemplateResponse = {
  data: import("@/lib/email/email-template-types").EmailTemplateListItem[];
  logoUrl: string;
};
