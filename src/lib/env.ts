import { z } from 'zod'

/**
 * Validate required environment variables at startup.
 *
 * Import this module early (e.g., top of payload.config.ts) to fail fast
 * instead of getting cryptic errors at runtime.
 */

const envSchema = z.object({
  // Required — app will not start without these
  DATABASE_URI: z.string().min(1, 'DATABASE_URI is required'),
  PAYLOAD_SECRET: z.string().min(16, 'PAYLOAD_SECRET must be at least 16 characters'),
  BETTER_AUTH_SECRET: z.string().min(16, 'BETTER_AUTH_SECRET must be at least 16 characters'),

  // Optional — features degrade gracefully without these
  WORDPRESS_URL: z.string().url().optional(),
  WORDPRESS_SSO_SECRET: z.string().min(1).optional(),
  SSO_COOKIE_DOMAIN: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM_ADDRESS: z.string().optional(),
  TRUSTED_PROXY_IPS: z.string().optional(),
  AUDIT_LOG_RETENTION_DAYS: z.coerce.number().positive().optional(),
})

export type Env = z.infer<typeof envSchema>

function validateEnv(): Env {
  const result = envSchema.safeParse(process.env)

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n')

    console.error(
      `\n❌ Environment validation failed:\n${formatted}\n\nFix the above issues and restart.\n`,
    )
    process.exit(1)
  }

  return result.data
}

export const env = validateEnv()
