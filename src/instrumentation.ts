export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.EMAIL_REDIS_URL) return;
  const { startEmailWorker } = await import("@/lib/email/email-queue");
  startEmailWorker();
}
