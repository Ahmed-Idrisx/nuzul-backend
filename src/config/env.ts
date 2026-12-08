import { existsSync } from "node:fs";
import { z } from "zod";

// Local development reads .env; Vercel and CI inject the variables directly.
// Tests load .env.test in vitest.setup.ts before this module runs.
if (process.env.NODE_ENV !== "test" && existsSync(".env")) {
  process.loadEnvFile(".env");
}

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().default(5000),

  DATABASE_URL: z.url(),

  // The frontend origin. Browsers reach the API through its /api rewrite,
  // so this is also the public base URL of the auth endpoints.
  FRONTEND_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),

  // Without SMTP settings, emails are written to the log (development only).
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().optional(),

  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", z.flattenError(parsed.error));
  throw new Error("Invalid environment variables");
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";
