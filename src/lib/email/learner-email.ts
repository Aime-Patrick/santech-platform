import { getServerEnv } from "@/lib/env";
import { dispatchEmail } from "./email-queue";
import { renderEmailTemplate } from "./email-template-service";

type LearnerWelcomeEmail = { to: string; firstName: string };
type EnrollmentEmail = { to: string; firstName: string; courseTitle: string; enrollmentStatus: string };

export async function sendLearnerWelcomeEmail({ to, firstName }: LearnerWelcomeEmail) {
  const env = getServerEnv();
  const loginUrl = `${env.APP_URL.replace(/\/$/, "")}/login`;
  try {
    const rendered = await renderEmailTemplate("LEARNER_WELCOME", { firstName: firstName || "there", loginUrl });
    await dispatchEmail({ to, ...rendered });
    return true;
  } catch (error) {
    console.error("Learner welcome email could not be queued.", error);
    return false;
  }
}

export async function sendEnrollmentConfirmationEmail({ to, firstName, courseTitle, enrollmentStatus }: EnrollmentEmail) {
  const env = getServerEnv();
  const loginUrl = `${env.APP_URL.replace(/\/$/, "")}/login`;
  try {
    const rendered = await renderEmailTemplate("ENROLLMENT_UPDATE", {
      firstName: firstName || "there",
      courseTitle,
      enrollmentStatus: enrollmentStatus.toLowerCase(),
      loginUrl,
    });
    await dispatchEmail({ to, ...rendered });
    return true;
  } catch (error) {
    console.error("Enrollment update email could not be queued.", error);
    return false;
  }
}
