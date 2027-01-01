/**
 * Version of the running server, set as Docker build args by deploy/setup.sh.
 * Read at runtime and only shown to super-admins and in server logs.
 */
export function getBuildInfo(): { version: string; commit?: string } {
  return {
    version: process.env.APP_VERSION || 'dev',
    commit: process.env.APP_COMMIT?.slice(0, 7) || undefined,
  }
}
