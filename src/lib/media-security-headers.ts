// Directly opened SVGs would otherwise run scripts in the app origin (stored XSS).
const SVG_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox"

export function mediaSecurityHeaders(mimeType: string): Record<string, string> {
  const headers: Record<string, string> = { 'X-Content-Type-Options': 'nosniff' }
  if (mimeType === 'image/svg+xml') headers['Content-Security-Policy'] = SVG_CSP
  return headers
}
