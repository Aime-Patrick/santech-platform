export const EMAIL_TEMPLATE_EVENTS = [
  { event: "INVITATION", label: "Account invitation", trigger: "An administrator invites a user." },
  { event: "PASSWORD_RESET", label: "Password reset", trigger: "A user requests a password reset." },
  { event: "LEARNER_WELCOME", label: "Learner welcome", trigger: "A learner account is registered." },
  { event: "ENROLLMENT_UPDATE", label: "Enrollment update", trigger: "An enrollment is submitted or its decision changes." },
  { event: "APPLICATION_SUBMITTED", label: "Application received", trigger: "A public training application is submitted." },
  { event: "APPLICATION_STATUS_UPDATE", label: "Application status update", trigger: "A reviewer changes an application status." },
] as const;

export type EmailTemplateEvent = (typeof EMAIL_TEMPLATE_EVENTS)[number]["event"];

export type EmailTemplateContent = {
  event: EmailTemplateEvent;
  name: string;
  subject: string;
  html: string;
  text: string;
  isEnabled: boolean;
  updatedAt?: string;
};

export type EmailTemplateListItem = EmailTemplateContent & {
  label: string;
  trigger: string;
};
