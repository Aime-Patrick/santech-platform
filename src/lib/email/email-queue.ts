import { Queue, Worker } from "bullmq";
import { getServerEnv } from "@/lib/env";

export type OutboundEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

const EMAIL_QUEUE_NAME = "platform-outbound-email";
let emailQueue: Queue<OutboundEmail> | null = null;
let emailWorker: Worker<OutboundEmail> | null = null;

function redisConnection() {
  const env = getServerEnv();
  if (!env.EMAIL_REDIS_URL) throw new Error("EMAIL_REDIS_URL is required to use the email queue.");
  const address = new URL(env.EMAIL_REDIS_URL);
  const database = address.pathname.replace(/^\//, "");
  return {
    host: address.hostname,
    port: Number(address.port || 6379),
    username: address.username ? decodeURIComponent(address.username) : undefined,
    password: address.password ? decodeURIComponent(address.password) : undefined,
    db: database ? Number(database) : undefined,
    tls: address.protocol === "rediss:" ? {} : undefined,
    maxRetriesPerRequest: null,
  };
}

function getEmailQueue() {
  if (!emailQueue) {
    emailQueue = new Queue<OutboundEmail>(EMAIL_QUEUE_NAME, {
      connection: redisConnection(),
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: "exponential", delay: 2_000 },
        removeOnComplete: { age: 86_400, count: 5_000 },
        removeOnFail: { age: 604_800 },
      },
    });
  }
  return emailQueue;
}

export async function deliverEmailNow(message: OutboundEmail) {
  const env = getServerEnv();
  if (env.EMAIL_PROVIDER !== "resend" || !env.RESEND_API_KEY) {
    throw new Error("Email delivery is not configured. Set EMAIL_PROVIDER=resend and RESEND_API_KEY.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [message.to], subject: message.subject, text: message.text, html: message.html }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend rejected the email (${response.status}): ${body.slice(0, 300)}`);
  }
}

export async function dispatchEmail(message: OutboundEmail) {
  const env = getServerEnv();
  if (env.EMAIL_REDIS_URL) {
    const job = await getEmailQueue().add("deliver", message);
    return { queued: true, jobId: String(job.id) };
  }

  await deliverEmailNow(message);
  return { queued: false, jobId: null };
}

export function startEmailWorker() {
  const env = getServerEnv();
  if (!env.EMAIL_REDIS_URL || emailWorker) return;

  emailWorker = new Worker<OutboundEmail>(
    EMAIL_QUEUE_NAME,
    (job) => deliverEmailNow(job.data),
    {
      connection: redisConnection(),
      concurrency: env.EMAIL_WORKER_CONCURRENCY,
      // Keep Resend below its typical burst ceiling while retries absorb transient 429s.
      limiter: { max: 2, duration: 1_000 },
    },
  );
  emailWorker.on("failed", (job, error) => {
    console.error("Email queue delivery attempt failed.", { jobId: job?.id, error: error.message });
  });
  emailWorker.on("error", (error) => {
    console.error("Email queue worker error.", error);
  });
}
