import type { EmailTemplateContent, EmailTemplateEvent } from "./email-template-types";

const SHELL_START = `<div style="margin:0;background:#edf3fa;padding:36px 16px;font-family:Arial,sans-serif;color:#07152d"><div style="margin:0 auto;max-width:560px;background:#fff;padding:36px;border-radius:12px"><img src="{{logoUrl}}" alt="SAN TECH" width="140" style="display:block;width:140px;height:auto;margin:0 0 24px">`;
const SHELL_END = `</div></div>`;
const BUTTON_STYLE = "display:inline-block;background:#0a1f44;color:#fff;padding:13px 20px;border-radius:8px;text-decoration:none;font-weight:700";

function shell(body: string) {
  return `${SHELL_START}${body}${SHELL_END}`;
}

export const DEFAULT_EMAIL_TEMPLATES: Record<EmailTemplateEvent, Omit<EmailTemplateContent, "event" | "isEnabled">> = {
  INVITATION: {
    name: "Account invitation",
    subject: "Your platform invitation",
    text: "Hello {{firstName}}, you have been invited to access the SAN TECH Platform.\n\n{{roleLabel}}: {{roleNames}}\n\nComplete your account: {{inviteUrl}}\n\nThis invitation expires in {{expiresInDays}} days.",
    html: shell(`<h1 style="margin:0 0 16px;font-size:28px;color:#0a1f44">Your platform invitation</h1><p style="font-size:16px;line-height:1.6">Hello {{firstName}}, you have been invited to access the SAN TECH Platform.</p><p style="font-size:14px;line-height:1.6;color:#52657e">{{roleLabel}}: <strong>{{roleNames}}</strong></p><p style="margin:28px 0"><a href="{{inviteUrl}}" style="${BUTTON_STYLE}">Complete your account</a></p><p style="font-size:13px;line-height:1.6;color:#71839a">This invitation expires in {{expiresInDays}} days. If you were not expecting it, you can ignore this email.</p>`),
  },
  PASSWORD_RESET: {
    name: "Password reset",
    subject: "Reset your password",
    text: "Hello {{firstName}}, use this link to reset your password. It expires in {{expiresInMinutes}} minutes and can only be used once: {{resetUrl}}\n\nIf you did not request this, you can ignore this email.",
    html: shell(`<h1 style="margin:0 0 16px;font-size:28px;color:#0a1f44">Reset your password</h1><p style="font-size:16px;line-height:1.6">Hello {{firstName}}, use the button below to choose a new password.</p><p style="margin:28px 0"><a href="{{resetUrl}}" style="${BUTTON_STYLE}">Reset password</a></p><p style="font-size:13px;line-height:1.6;color:#71839a">This link expires in {{expiresInMinutes}} minutes and can only be used once. If you did not request this, you can ignore this email.</p>`),
  },
  LEARNER_WELCOME: {
    name: "Learner welcome",
    subject: "Welcome to SAN TECH Platform",
    text: "Hello {{firstName}}, your learner account is ready. Sign in here: {{loginUrl}}\n\nUse the password you created during registration. For security, we never send passwords by email.",
    html: shell(`<h1 style="margin:0 0 16px;font-size:28px;color:#0a1f44">Welcome, {{firstName}}</h1><p style="font-size:16px;line-height:1.6">Your learner account is ready. Use the password you created during registration.</p><p style="margin:28px 0"><a href="{{loginUrl}}" style="${BUTTON_STYLE}">Open your platform</a></p><p style="font-size:13px;line-height:1.6;color:#71839a">For your security, we never send passwords by email.</p>`),
  },
  ENROLLMENT_UPDATE: {
    name: "Enrollment update",
    subject: "Enrollment update: {{courseTitle}}",
    text: "Hello {{firstName}}, your enrollment request for {{courseTitle}} is {{enrollmentStatus}}. Sign in to view your course: {{loginUrl}}",
    html: shell(`<h1 style="margin:0 0 16px;font-size:28px;color:#0a1f44">Enrollment update</h1><p style="font-size:16px;line-height:1.6">Hello {{firstName}}, your request for <strong>{{courseTitle}}</strong> is <strong>{{enrollmentStatus}}</strong>.</p><p style="margin:28px 0"><a href="{{loginUrl}}" style="${BUTTON_STYLE}">Open your learner account</a></p>`),
  },
  APPLICATION_SUBMITTED: {
    name: "Application received",
    subject: "We received your SAN TECH application",
    text: "Hello {{firstName}}, we received your application for {{courseTitle}}.\n\n{{paymentInstructions}}\n\n{{paymentMethods}}\n\nUse your secure application portal to check the status and upload your proof of payment: {{portalUrl}}",
    html: shell(`<h1 style="margin:0 0 16px;font-size:28px;color:#0a1f44">Application received</h1><p style="font-size:16px;line-height:1.6">Hello {{firstName}}, we received your application for <strong>{{courseTitle}}</strong>.</p><h2 style="margin:24px 0 8px;font-size:18px;color:#0a1f44">Payment instructions</h2><p style="white-space:pre-wrap;font-size:14px;line-height:1.6;color:#52657e">{{paymentInstructions}}</p><p style="white-space:pre-wrap;font-size:14px;line-height:1.6;color:#52657e">{{paymentMethods}}</p><p style="margin:28px 0"><a href="{{portalUrl}}" style="${BUTTON_STYLE}">Continue application</a></p><p style="font-size:13px;line-height:1.6;color:#71839a">Use this secure link to check your application status and upload your proof of payment.</p>`),
  },
  APPLICATION_STATUS_UPDATE: {
    name: "Application status update",
    subject: "Your application status: {{status}}",
    text: "Hello {{firstName}}, your application for {{courseTitle}} is now {{status}}. {{nextStep}}\n\nView your status and continue account setup using this secure link: {{portalUrl}}",
    html: shell(`<h1 style="margin:0 0 16px;font-size:28px;color:#0a1f44">Application update</h1><p style="font-size:16px;line-height:1.6">Hello {{firstName}}, your application for <strong>{{courseTitle}}</strong> is now <strong>{{status}}</strong>.</p><p style="font-size:14px;line-height:1.6;color:#52657e">{{nextStep}}</p><p style="margin:28px 0"><a href="{{portalUrl}}" style="${BUTTON_STYLE}">View application</a></p>`),
  },
};

export function getDefaultEmailTemplate(event: EmailTemplateEvent): EmailTemplateContent {
  return { event, ...DEFAULT_EMAIL_TEMPLATES[event], isEnabled: true };
}
