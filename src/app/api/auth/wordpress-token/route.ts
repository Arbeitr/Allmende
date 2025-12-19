import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import * as jose from "jose"

/**
 * WordPress SSO Token Endpoint
 * 
 * Generates a short-lived, single-use JWT token for WordPress SSO.
 * 
 * Flow:
 * 1. User logs into Brand Platform via better-auth
 * 2. User clicks "Login to WordPress" or visits WordPress
 * 3. Frontend calls this endpoint to get a JWT token
 * 4. User is redirected to WordPress with token
 * 5. WordPress validates token and creates local session
 * 
 * Token Security:
 * - HS256 signed with shared secret
 * - 60-second expiry (very short-lived)
 * - Single-use via jti claim (WordPress should track used tokens)
 * - Contains user email, name, role for WordPress account creation
 * 
 * Environment Variables Required:
 * - WORDPRESS_SSO_SECRET: Shared secret with WordPress plugin
 * - WORDPRESS_URL: WordPress site URL (e.g., http://qupils.local)
 */

export async function POST(request: NextRequest) {
  try {
    // Verify better-auth session
    const session = await auth.api.getSession({
      headers: await headers(),
    })

    if (!session?.user) {
      return NextResponse.json(
        { error: "Not authenticated" },
        { status: 401 }
      )
    }

    // Get shared secret from environment
    const secret = process.env.WORDPRESS_SSO_SECRET
    if (!secret) {
      console.error("WORDPRESS_SSO_SECRET not configured")
      return NextResponse.json(
        { error: "SSO not configured" },
        { status: 500 }
      )
    }

    // Generate unique token ID for single-use tracking
    const jti = crypto.randomUUID()

    // Create JWT payload
    const payload = {
      // Standard JWT claims
      sub: session.user.id,
      jti, // Unique ID for single-use validation
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 60, // 60 second expiry
      
      // User data for WordPress
      email: session.user.email,
      name: session.user.name || session.user.email.split("@")[0],
      role: mapRoleToWordPress(session.user.role || "viewer"),
    }

    // Sign the JWT
    const secretKey = new TextEncoder().encode(secret)
    const token = await new jose.SignJWT(payload)
      .setProtectedHeader({ alg: "HS256" })
      .sign(secretKey)

    // Return the token and WordPress URL
    const wordpressUrl = process.env.WORDPRESS_URL || "http://qupils.local"
    
    return NextResponse.json({
      token,
      redirectUrl: `${wordpressUrl}/wp-login.php?sso_token=${token}`,
    })

  } catch (error) {
    console.error("WordPress token error:", error)
    return NextResponse.json(
      { error: "Failed to generate SSO token" },
      { status: 500 }
    )
  }
}

/**
 * Map better-auth roles to WordPress roles
 * 
 * Better-auth -> WordPress:
 * - admin -> administrator
 * - creator -> editor
 * - viewer -> subscriber
 */
function mapRoleToWordPress(role: string): string {
  const roleMap: Record<string, string> = {
    admin: "administrator",
    creator: "editor",
    viewer: "subscriber",
  }
  return roleMap[role] || "subscriber"
}

/**
 * GET endpoint for debugging (only in development)
 */
export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Not available in production" },
      { status: 404 }
    )
  }

  // Check if WordPress SSO is configured
  const configured = Boolean(process.env.WORDPRESS_SSO_SECRET)
  const wordpressUrl = process.env.WORDPRESS_URL || "http://qupils.local"

  return NextResponse.json({
    status: "WordPress SSO Endpoint",
    configured,
    wordpressUrl,
    note: "POST to this endpoint with a valid session to get a token",
  })
}
