import { dispatchEmail } from "@/lib/email/email-queue";
import { renderEmailTemplate } from "@/lib/email/email-template-service";
import { getApplicationPaymentSettings } from "@/lib/services/application-payment-settings-service";

type ApplicationEmailInput = {
  to: string;
  firstName: string;
  courseTitle: string;
  portalUrl: string;
};

type ApplicationSubmittedEmailInput = ApplicationEmailInput & { feeAmount: number; feeCurrency: string };

function paymentMethodsText(methods: Array<{ name: string; instructions: string }>) {
  return methods.length
    ? methods.map((method) => `${method.name}\n${method.instructions}`).join("\n\n")
    : "Payment options will be shared by the admissions team. Please wait for confirmed instructions before making a payment.";
}

export async function sendApplicationSubmittedEmail(input: ApplicationSubmittedEmailInput) {
  const settings = await getApplicationPaymentSettings();
  const paymentRequired = input.feeAmount > 0;
  const rendered = await renderEmailTemplate("APPLICATION_SUBMITTED", {
    firstName: input.firstName || "there",
    courseTitle: input.courseTitle || "your selected training",
    portalUrl: input.portalUrl,
    paymentInstructions: paymentRequired
      ? `Fee due: ${new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(input.feeAmount)} ${input.feeCurrency}. ${settings.instructions || "Review the verified payment options below. If no option is listed, wait for confirmed details from admissions."}`
      : "No payment is required for this application. The admissions team will review your submission.",
    paymentMethods: paymentRequired ? paymentMethodsText(settings.paymentMethods) : "",
  });
  await dispatchEmail({ to: input.to, ...rendered });
}

export async function sendApplicationStatusEmail(input: ApplicationEmailInput & { status: string; nextStep: string }) {
  const rendered = await renderEmailTemplate("APPLICATION_STATUS_UPDATE", {
    firstName: input.firstName || "there",
    courseTitle: input.courseTitle || "your training application",
    portalUrl: input.portalUrl,
    status: input.status.replaceAll("_", " ").toLowerCase(),
    nextStep: input.nextStep,
  });
  await dispatchEmail({ to: input.to, ...rendered });
}
