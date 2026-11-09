import { z } from 'zod'

/**
 * Validate required environment variables at startup.
 *
 * Import this module early (e.g., top of payload.config.ts) to fail fast
 * instead of getting cryptic errors at runtime.
 */

/**
 * SSRF protection: true if the URL uses HTTPS and does not point to a
 * loopback, RFC1918 or link-local host.
 */
function isPublicHttpsUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return false
    const hostname = parsed.hostname
    // Reject loopback
    if (hostname === 'localhost' || hostname === '[::1]' || hostname === '::1') return false
    // Reject loopback, RFC1918 and link-local IPv4
    const ipv4Match = hostname.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
    if (ipv4Match) {
      const [, a, b] = ipv4Match.map(Number)
      if (a === 0 || a === 127) return false
      if (a === 10) return false
      if (a === 172 && b >= 16 && b <= 31) return false
      if (a === 192 && b === 168) return false
      if (a === 169 && b === 254) return false
    }
    return true
  } catch {
    return false
  }
}

const isProduction = process.env.NODE_ENV === 'production'

const envSchema = z.object({
  // Required — app will not start without these
  DATABASE_URI: z.string().min(1, 'DATABASE_URI is required'),
  PAYLOAD_SECRET: z.string().min(16, 'PAYLOAD_SECRET must be at least 16 characters'),
  BETTER_AUTH_SECRET: z.string().min(16, 'BETTER_AUTH_SECRET must be at least 16 characters'),

  // Optional — features degrade gracefully without these
  WORDPRESS_URL: z
    .string()
    .url()
    .refine((v) => /^https?:\/\//.test(v), { message: 'WORDPRESS_URL must be an http(s) URL' })
    .refine((v) => !isProduction || isPublicHttpsUrl(v), {
      message: 'WORDPRESS_URL must be an HTTPS URL on a non-private host in production',
    })
    .optional(),
  WORDPRESS_SSO_SECRET: z.string().min(1).optional(),
  SSO_COOKIE_DOMAIN: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM_ADDRESS: z.string().optional(),
  TRUSTED_PROXY_IPS: z.string().optional(),
  AUDIT_LOG_RETENTION_DAYS: z.coerce.number().positive().optional(),

  // OIDC SSO (optional — feature flag controlled via PlatformSettings)
  YUNOHOST_OIDC_DISCOVERY_URL: z
    .string()
    .optional()
    .refine((v) => !v || isPublicHttpsUrl(v), {
      message: 'YUNOHOST_OIDC_DISCOVERY_URL must be an HTTPS URL on a non-private host',
    }),
  YUNOHOST_OIDC_CLIENT_ID: z.string().optional(),
  YUNOHOST_OIDC_CLIENT_SECRET: z.string().optional(),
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

// Skip strict validation during Next.js build phase — secrets are not available
// in the Docker builder stage and should not be baked into the image.
// Full validation runs at runtime (server start).
const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build'

export const env = isBuildPhase ? (process.env as unknown as Env) : validateEnv()
