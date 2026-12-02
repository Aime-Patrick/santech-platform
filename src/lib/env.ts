import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  APP_URL: z.url().default("http://localhost:3000"),
  CMS_SSO_SECRET: z.string().optional(),
  APPLICATION_PORTAL_SECRET: z.string().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  EMAIL_PROVIDER: z.enum(["resend", "smtp"]).default("resend"),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("SAN TECH Platform <no-reply@example.com>"),
  EMAIL_LOGO_URL: z.preprocess((value) => value === "" ? undefined : value, z.url().optional()),
  EMAIL_REDIS_URL: z.preprocess((value) => value === "" ? undefined : value, z.url().optional()),
  EMAIL_WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(5),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
});

export function getServerEnv() {
  return serverEnvSchema.parse(process.env);
}
