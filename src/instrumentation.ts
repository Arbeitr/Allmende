export async function register() {
  // Errors are reported on demand (see onRequestError); nothing to initialise
}

export async function onRequestError(error: unknown, request: { path: string; method: string }) {
  // Positive runtime check so webpack drops the Node-only import from the edge bundle
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { captureError } = await import('@/lib/error-tracking')
    captureError(error, { route: request.path, method: request.method })
  }
}
