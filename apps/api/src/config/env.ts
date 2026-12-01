import { z } from 'zod';

const optional = z
  .string()
  .trim()
  .transform((value) => (value === '' ? undefined : value))
  .optional();

const productionOnly = [
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
  'WHATSAPP_PHONE_NUMBER',
  'SENTRY_DSN',
  'RESEND_API_KEY',
  'MAIL_FROM',
] as const;

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: z
      .string()
      .regex(/^postgres(ql)?:\/\//, 'must be a postgresql:// connection string'),
    FRONTEND_URL: z.url().default('http://localhost:3000'),
    SESSION_SECRET: z.string().min(32, 'must be at least 32 characters'),
    ANALYTICS_HASH_SALT_SECRET: z.string().min(32, 'must be at least 32 characters'),
    CLOUDINARY_CLOUD_NAME: optional,
    CLOUDINARY_API_KEY: optional,
    CLOUDINARY_API_SECRET: optional,
    WHATSAPP_PHONE_NUMBER: optional,
    SENTRY_DSN: optional,
    RESEND_API_KEY: optional,
    MAIL_FROM: optional,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    for (const key of productionOnly) {
      if (!env[key]) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'is required in production' });
      }
    }
  });

type ParsedEnv = z.infer<typeof envSchema>;
/** MAIL_FROM falls back to Resend's test sender outside production. */
export type Env = Omit<ParsedEnv, 'MAIL_FROM'> & { MAIL_FROM: string };

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(result.error)}`);
  }
  return { ...result.data, MAIL_FROM: result.data.MAIL_FROM ?? DEV_MAIL_FROM };
}

const DEV_MAIL_FROM = 'OMO-OYE Enterprise <onboarding@resend.dev>';
