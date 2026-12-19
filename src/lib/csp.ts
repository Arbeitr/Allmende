export interface CspOptions {
  nonce: string
  isDev?: boolean
  wordpressUrl?: string
  reportUri?: string
}

export const CSP_REPORT_PATH = '/api/csp-report'

// Payload's admin layout (ResolveThemeOnClient, >=3.9x) renders an inline theme script without a nonce.
// Hash of that script; re-check it (console CSP error on /admin) when upgrading Payload.
export const PAYLOAD_THEME_SCRIPT_HASH = "'sha256-eW4XVtkvWTCtmjlnNAPE5rZMcNdfXCcVtmT7b4zs/SM='"

export function generateNonce(): string {
  return btoa(crypto.randomUUID())
}

/** Enforced by default; CSP_REPORT_ONLY=true switches to report-only (e.g. to debug a violation). */
export function isCspReportOnly(env: Record<string, string | undefined> = process.env): boolean {
  return env.CSP_REPORT_ONLY === 'true'
}

export function cspHeaderName(reportOnly: boolean): string {
  return reportOnly ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy'
}

export function buildCsp({
  nonce,
  isDev = false,
  wordpressUrl,
  reportUri = CSP_REPORT_PATH,
}: CspOptions): string {
  const scriptSrc = ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", PAYLOAD_THEME_SCRIPT_HASH]
  // React Refresh needs eval in dev only
  if (isDev) scriptSrc.push("'unsafe-eval'")

  const connectSrc = ["'self'", 'https://fonts.googleapis.com', 'https://fonts.gstatic.com']
  if (wordpressUrl) connectSrc.push(wordpressUrl)

  const directives = [
    `default-src 'self'`,
    `script-src ${scriptSrc.join(' ')}`,
    // Tailwind/Radix/BrandFontFaces rely on inline styles
    `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`,
    `img-src 'self' data: blob:`,
    `font-src 'self' data: https://fonts.gstatic.com`,
    `connect-src ${connectSrc.join(' ')}`,
    `frame-ancestors 'self'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `object-src 'none'`,
    `report-uri ${reportUri}`,
  ]
  return directives.join('; ')
}
