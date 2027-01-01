export async function register() {
  // Error reporting needs no setup (see onRequestError)
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { logger } = await import('@/lib/logger')
    const { getBuildInfo } = await import('@/lib/version')
    logger.info(getBuildInfo(), 'Server starting')
  }
}

export async function onRequestError(error: unknown, request: { path: string; method: string }) {
  // Positive runtime check so webpack drops the Node-only import from the edge bundle
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { captureError } = await import('@/lib/error-tracking')
    captureError(error, { route: request.path, method: request.method })
  }
}
