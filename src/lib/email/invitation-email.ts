import { dispatchEmail } from "./email-queue";
import { renderEmailTemplate } from "./email-template-service";

type InvitationEmail = {
  to: string;
  firstName: string;
  roleNames: string[];
  inviteUrl: string;
  expiresInDays: number;
};

export async function sendInvitationEmail({ to, firstName, roleNames, inviteUrl, expiresInDays }: InvitationEmail) {
  const rendered = await renderEmailTemplate("INVITATION", {
    firstName: firstName || "there",
    roleNames: roleNames.join(", "),
    roleLabel: roleNames.length === 1 ? "Assigned role" : "Assigned roles",
    inviteUrl,
    expiresInDays: String(expiresInDays),
  });
  await dispatchEmail({ to, ...rendered });
}
