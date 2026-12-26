import { z } from "zod";

export const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  APP_VERSION: z.string().min(1).default("2.0.0"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),

  CORS_ORIGINS: z.string().default("http://localhost:3000"),

  DATABASE_URL: z
    .string()
    .url()
    .default("postgresql://pms:pms_secret@localhost:5432/pms_db"),

  MINIO_ENDPOINT: z.string().url().default("http://localhost:9000"),
  MINIO_ACCESS_KEY: z.string().min(1).default("minioadmin"),
  MINIO_SECRET_KEY: z.string().min(1).default("minioadmin"),
  MINIO_BUCKET: z.string().min(1).default("pms-assets"),

  SMTP_HOST: z.string().min(1).default("localhost"),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  MAILPIT_HTTP_URL: z.string().url().default("http://localhost:8025"),

  THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60_000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
  IDEMPOTENCY_TTL_MS: z.coerce.number().int().positive().default(86_400_000),

  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default("dev-access-secret-change-in-production"),
  JWT_ACCESS_TTL: z.string().default("15m"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default("dev-refresh-secret-change-in-production"),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().min(7).max(30).default(14),
  COOKIE_SECURE: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  CLIENT_URL: z.string().url().default("http://localhost:3000"),
  EMAIL_FROM: z.string().email().default("noreply@pms.local"),
});

export type EnvConfig = z.infer<typeof envSchema>;

const DEV_ACCESS_SECRET = "dev-access-secret-change-in-production";
const DEV_REFRESH_SECRET = "dev-refresh-secret-change-in-production";

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  if (parsed.data.NODE_ENV === "production") {
    const errors: string[] = [];
    if (
      parsed.data.JWT_ACCESS_SECRET === DEV_ACCESS_SECRET ||
      parsed.data.JWT_ACCESS_SECRET.length < 32
    ) {
      errors.push(
        "JWT_ACCESS_SECRET must be at least 32 chars and not the dev default in production",
      );
    }
    if (
      parsed.data.JWT_REFRESH_SECRET === DEV_REFRESH_SECRET ||
      parsed.data.JWT_REFRESH_SECRET.length < 32
    ) {
      errors.push(
        "JWT_REFRESH_SECRET must be at least 32 chars and not the dev default in production",
      );
    }
    if (!parsed.data.COOKIE_SECURE) {
      errors.push("COOKIE_SECURE must be true in production");
    }
    if (errors.length > 0) {
      throw new Error(
        `Insecure production environment configuration: ${errors.join("; ")}`,
      );
    }
  }

  return parsed.data;
}

export function parseCorsOrigins(rawOrigins: string): string[] | boolean {
  const trimmed = rawOrigins.trim();
  if (trimmed === "*") {
    return true;
  }
  return trimmed
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}
