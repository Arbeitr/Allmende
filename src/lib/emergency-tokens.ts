/**
 * Emergency Access Token System
 *
 * Provides secure offline authentication for WordPress when Brand Platform is unavailable.
 * Implements two mechanisms:
 *
 * 1. Emergency Tokens: 30-day signed JWTs, verified via HMAC hash stored in WordPress
 * 2. Backup Codes: 10 one-time 8-character codes, stored as PBKDF2 hashes
 *
 * SECURITY MODEL (Zero-Trust):
 * - No credentials ever leave Brand Platform
 * - Only verification hashes are synced to WordPress
 * - WordPress cannot reverse hashes to obtain tokens/codes
 * - All sync operations are push-only from Brand Platform
 */

import * as jose from "jose"
import * as crypto from "crypto"

// ============================================================================
// Types
// ============================================================================

export interface EmergencyToken {
  /** The signed JWT token (shown to user once, never stored) */
  token: string
  /** HMAC-SHA256 hash for WordPress storage */
  verificationHash: string
  /** Expiry timestamp in milliseconds */
  expiresAt: number
}

export interface BackupCodes {
  /** Plain text codes (shown to user once, never stored) */
  codes: string[]
  /** PBKDF2 hashes for WordPress storage */
  hashes: string[]
  /** Random salt used for PBKDF2 */
  salt: string
}

export interface EmergencyCredentials {
  token: EmergencyToken
  backupCodes: BackupCodes
}

// ============================================================================
// Configuration
// ============================================================================

const EMERGENCY_TOKEN_VALIDITY_DAYS = parseInt(
  process.env.WORDPRESS_SSO_EMERGENCY_TOKEN_DAYS || "30",
  10
)
const BACKUP_CODE_COUNT = parseInt(
  process.env.WORDPRESS_SSO_BACKUP_CODE_COUNT || "10",
  10
)
const BACKUP_CODE_LENGTH = 8
const PBKDF2_ITERATIONS = 100000
const PBKDF2_KEY_LENGTH = 32

// ============================================================================
// Emergency Token Generation
// ============================================================================

/**
 * Generate a 30-day emergency access token for a user.
 *
 * The token is a HS256-signed JWT containing:
 * - sub: User ID
 * - email: User email
 * - type: 'emergency_access' (to distinguish from SSO tokens)
 * - nonce: Random value for uniqueness
 * - exp: Expiry timestamp
 *
 * @param userId - Brand Platform user ID
 * @param email - User email address
 * @param secret - Shared secret (WORDPRESS_SSO_SECRET)
 * @param validityDays - Token validity in days (default: 30)
 * @returns EmergencyToken with token string, verification hash, and expiry
 */
export async function generateEmergencyToken(
  userId: string,
  email: string,
  secret: string,
  validityDays: number = EMERGENCY_TOKEN_VALIDITY_DAYS
): Promise<EmergencyToken> {
  const expiresAt = Date.now() + validityDays * 24 * 60 * 60 * 1000
  const nonce = crypto.randomBytes(16).toString("hex")

  const secretKey = new TextEncoder().encode(secret)

  const token = await new jose.SignJWT({
    sub: userId,
    email: email.toLowerCase(),
    type: "emergency_access",
    nonce,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt / 1000))
    .sign(secretKey)

  // Compute verification hash - this is what WordPress stores
  const verificationHash = computeTokenVerificationHash(token, secret)

  return {
    token,
    verificationHash,
    expiresAt,
  }
}

/**
 * Compute HMAC-SHA256 verification hash for an emergency token.
 *
 * WordPress stores this hash and compares against hmac(submitted_token, secret)
 * to verify authenticity without needing to decode the JWT.
 *
 * @param token - The emergency token JWT
 * @param secret - Shared secret
 * @returns Hex-encoded HMAC-SHA256 hash
 */
export function computeTokenVerificationHash(
  token: string,
  secret: string
): string {
  return crypto.createHmac("sha256", secret).update(token).digest("hex")
}

/**
 * Verify an emergency token (Brand Platform side - for testing/validation).
 *
 * Note: WordPress performs its own verification using hash comparison.
 * This function is for Brand Platform internal use only.
 *
 * @param token - The emergency token JWT
 * @param secret - Shared secret
 * @returns Decoded payload if valid, null if invalid
 */
export async function verifyEmergencyToken(
  token: string,
  secret: string
): Promise<jose.JWTPayload | null> {
  try {
    const secretKey = new TextEncoder().encode(secret)
    const { payload } = await jose.jwtVerify(token, secretKey)

    // Verify it's an emergency access token
    if (payload.type !== "emergency_access") {
      return null
    }

    return payload
  } catch {
    return null
  }
}

// ============================================================================
// Backup Codes Generation
// ============================================================================

/**
 * Generate one-time backup codes for emergency access.
 *
 * Codes are 8-character alphanumeric strings (uppercase for readability).
 * Each code can only be used once - WordPress removes the hash after successful use.
 *
 * @param count - Number of codes to generate (default: 10)
 * @returns BackupCodes with plain codes (for user), hashes (for WordPress), and salt
 */
export function generateBackupCodes(
  count: number = BACKUP_CODE_COUNT
): BackupCodes {
  const salt = crypto.randomBytes(16).toString("hex")
  const codes: string[] = []
  const hashes: string[] = []

  for (let i = 0; i < count; i++) {
    // Generate 8-character alphanumeric code (uppercase for readability)
    const code = crypto
      .randomBytes(4)
      .toString("hex")
      .toUpperCase()
      .slice(0, BACKUP_CODE_LENGTH)

    codes.push(code)
    hashes.push(hashBackupCode(code, salt))
  }

  return { codes, hashes, salt }
}

/**
 * Hash a backup code using PBKDF2.
 *
 * Uses 100,000 iterations with SHA-256 for brute-force resistance.
 *
 * @param code - Plain text backup code
 * @param salt - Random salt (shared across all codes for a user)
 * @returns Hex-encoded PBKDF2 hash
 */
export function hashBackupCode(code: string, salt: string): string {
  return crypto
    .pbkdf2Sync(
      code.toUpperCase(), // Normalize to uppercase
      salt,
      PBKDF2_ITERATIONS,
      PBKDF2_KEY_LENGTH,
      "sha256"
    )
    .toString("hex")
}

/**
 * Verify a backup code against stored hashes (Brand Platform side).
 *
 * Note: WordPress performs its own verification.
 * This function is for Brand Platform internal use only.
 *
 * @param code - Submitted backup code
 * @param hashes - Array of stored PBKDF2 hashes
 * @param salt - Salt used for hashing
 * @returns Index of matching hash if valid, -1 if invalid
 */
export function verifyBackupCode(
  code: string,
  hashes: string[],
  salt: string
): number {
  const submittedHash = hashBackupCode(code, salt)

  for (let i = 0; i < hashes.length; i++) {
    // Use timing-safe comparison to prevent timing attacks
    if (
      hashes[i] &&
      crypto.timingSafeEqual(
        Buffer.from(submittedHash, "hex"),
        Buffer.from(hashes[i], "hex")
      )
    ) {
      return i
    }
  }

  return -1
}

// ============================================================================
// Combined Generation
// ============================================================================

/**
 * Generate complete emergency credentials for a user.
 *
 * This is the main function to call when:
 * - User first sets up emergency access
 * - User requests credential regeneration
 * - Automatic regeneration on SSO login (if backup codes depleted)
 *
 * @param userId - Brand Platform user ID
 * @param email - User email address
 * @param secret - Shared secret (WORDPRESS_SSO_SECRET)
 * @returns Complete emergency credentials (token + backup codes)
 */
export async function generateEmergencyCredentials(
  userId: string,
  email: string,
  secret: string
): Promise<EmergencyCredentials> {
  const [token, backupCodes] = await Promise.all([
    generateEmergencyToken(userId, email, secret),
    Promise.resolve(generateBackupCodes()),
  ])

  return { token, backupCodes }
}

// ============================================================================
// Formatting Helpers
// ============================================================================

/**
 * Format backup codes for display to user.
 *
 * Groups codes in pairs with dashes for readability:
 * ABCD-1234 EFGH-5678
 *
 * @param codes - Array of backup codes
 * @returns Formatted string for display/download
 */
export function formatBackupCodesForDisplay(codes: string[]): string {
  return codes
    .map((code, index) => {
      // Insert dash in middle for readability: ABCD1234 -> ABCD-1234
      const formatted = `${code.slice(0, 4)}-${code.slice(4)}`
      return `${(index + 1).toString().padStart(2, "0")}. ${formatted}`
    })
    .join("\n")
}

/**
 * Generate downloadable text content for backup codes.
 *
 * Includes header with instructions and timestamp.
 *
 * @param codes - Array of backup codes
 * @param email - User email for identification
 * @returns Text content for download
 */
export function generateBackupCodesDownload(
  codes: string[],
  email: string
): string {
  const header = `Brand Platform Emergency Backup Codes
=====================================
Account: ${email}
Generated: ${new Date().toISOString()}

IMPORTANT:
- Each code can only be used once
- Store these codes in a secure location
- Use these codes to login to WordPress when Brand Platform is unavailable

Codes:
------
`
  return header + formatBackupCodesForDisplay(codes)
}
