import { dispatchEmail } from "./email-queue";
import { renderEmailTemplate } from "./email-template-service";

export async function sendPasswordResetEmail(input: { to: string; firstName: string; resetUrl: string }) {
  const rendered = await renderEmailTemplate("PASSWORD_RESET", {
    firstName: input.firstName || "there",
    resetUrl: input.resetUrl,
    expiresInMinutes: "30",
  });
  await dispatchEmail({ to: input.to, ...rendered });
}
