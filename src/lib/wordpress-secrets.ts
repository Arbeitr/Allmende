import * as crypto from 'crypto'

/**
 * Secrets accepted when verifying inbound WordPress signatures: the current
 * WORDPRESS_SSO_SECRET plus the optional WORDPRESS_SSO_SECRET_PREVIOUS, which
 * allows rotating the secret without downtime.
 */
export function getWordPressVerificationSecrets(): string[] {
  return [process.env.WORDPRESS_SSO_SECRET, process.env.WORDPRESS_SSO_SECRET_PREVIOUS].filter(
    (secret): secret is string => Boolean(secret),
  )
}

/**
 * Constant-time check of a hex HMAC-SHA256 signature against all accepted secrets.
 * Returns false for malformed (non-hex or wrong-length) signatures instead of throwing.
 */
export function verifyWordPressSignature(message: string, signatureHex: string): boolean {
  if (!/^[0-9a-f]{64}$/i.test(signatureHex)) return false
  const provided = Buffer.from(signatureHex, 'hex')

  return getWordPressVerificationSecrets().some((secret) => {
    const expected = crypto.createHmac('sha256', secret).update(message).digest()
    return crypto.timingSafeEqual(provided, expected)
  })
}
