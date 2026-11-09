import { isIP } from 'node:net'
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

// Empty values (e.g. `RESEND_API_KEY=` in .env) mean "unset"; consumers apply their own defaults.
const emptyToUndefined = (v: unknown) => (v === '' ? undefined : v)

const optionalPositiveInt = z.preprocess(
  emptyToUndefined,
  z.coerce.number().int('must be a whole number').positive('must be positive').optional(),
)

const optionalUrl = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .url()
    .refine((v) => /^https?:\/\//.test(v), 'must be an http(s) URL')
    .optional(),
)

function isIpOrCidr(entry: string): boolean {
  const [ip, prefix, ...rest] = entry.split('/')
  const version = isIP(ip)
  if (!version || rest.length > 0) return false
  if (prefix === undefined) return true
  const bits = Number(prefix)
  return /^\d+$/.test(prefix) && bits <= (version === 4 ? 32 : 128)
}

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
  WORDPRESS_SSO_SOFT_DELETE: z.preprocess(emptyToUndefined, z.enum(['true', 'false']).optional()),
  WORDPRESS_SSO_BACKUP_CODE_COUNT: optionalPositiveInt,
  SSO_COOKIE_DOMAIN: z.string().optional(),
  BETTER_AUTH_URL: optionalUrl,
  NEXT_PUBLIC_SERVER_URL: optionalUrl,
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM_ADDRESS: z.string().optional(),
  TRUSTED_PROXY_IPS: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .refine((v) => v.split(',').every((entry) => isIpOrCidr(entry.trim())), {
        message: 'TRUSTED_PROXY_IPS must be a comma-separated list of IP addresses or CIDR ranges',
      })
      .optional(),
  ),

  // Limits and retention (defaults live where each value is read)
  RATE_LIMIT_AUTH_PER_IP: optionalPositiveInt,
  RATE_LIMIT_AUTH_PER_USER: optionalPositiveInt,
  INVITATION_DAILY_LIMIT: optionalPositiveInt,
  AUDIT_LOG_RETENTION_DAYS: optionalPositiveInt,
  ACTIVITY_LOG_RETENTION_DAYS: optionalPositiveInt,
  MEDIA_VARIANT_CACHE_MAX_MB: optionalPositiveInt,

  // OIDC SSO (optional — feature flag controlled via PlatformSettings)
  YUNOHOST_OIDC_DISCOVERY_URL: z
    .string()
    .optional()
    .refine((v) => !v || isPublicHttpsUrl(v), {
      message: 'YUNOHOST_OIDC_DISCOVERY_URL must be an HTTPS URL on a non-private host',
    }),
  YUNOHOST_OIDC_CLIENT_ID: z.string().optional(),
  YUNOHOST_OIDC_CLIENT_SECRET: z.string().optional(),
  POCKET_ID_URL: optionalUrl,
  POCKET_ID_API_KEY: z.string().optional(),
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
