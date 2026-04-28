/**
 * Health Check Endpoint
 *
 * Simple endpoint for external services (WordPress) to verify Brand Platform availability.
 * Used by WordPress SSO plugin to determine whether to show normal login flow
 * or emergency/offline login form.
 *
 * No authentication required - intentionally lightweight for fast response.
 */

import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      timestamp: Date.now(),
      version: process.env.npm_package_version || '1.0.0',
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        ...(process.env.WORDPRESS_URL && {
          'Access-Control-Allow-Origin': process.env.WORDPRESS_URL,
        }),
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
      },
    },
  )
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      ...(process.env.WORDPRESS_URL && {
        'Access-Control-Allow-Origin': process.env.WORDPRESS_URL,
      }),
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Max-Age': '86400',
    },
  })
}
