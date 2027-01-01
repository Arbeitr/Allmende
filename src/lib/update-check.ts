/**
 * Looks for a newer platform release on GitHub, for the super-admin dashboard.
 * Disable with UPDATE_CHECK_ENABLED=false.
 */
import { createLogger } from '@/lib/logger'
import { getBuildInfo } from '@/lib/version'

const log = createLogger('update-check')

// Not /releases/latest: the WordPress plugin releases share the repository
const RELEASES_URL = 'https://api.github.com/repos/Arbeitr/Allmende/releases?per_page=50'
const CACHE_MS = 6 * 60 * 60 * 1000
const VERSION = /^v(\d{4})\.(\d{1,2})\.(\d+)$/

interface Release {
  tag_name: string
  html_url: string
  draft: boolean
  prerelease: boolean
}

export interface AvailableUpdate {
  version: string
  url: string
}

const compareVersions = (a: string, b: string): number => {
  const [left, right] = [a, b].map((version) => VERSION.exec(version)!.slice(1).map(Number))
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2]
}

async function fetchNewestRelease(): Promise<Release | undefined> {
  try {
    const response = await fetch(RELEASES_URL, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'brand-platform' },
      signal: AbortSignal.timeout(3000),
    })
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`)
    const releases = (await response.json()) as Release[]
    return releases
      .filter((r) => !r.draft && !r.prerelease && VERSION.test(r.tag_name))
      .sort((a, b) => compareVersions(b.tag_name, a.tag_name))[0]
  } catch (error) {
    log.debug({ err: error }, 'Update check failed')
    return undefined
  }
}

// Failures are cached too, so an unreachable GitHub is not asked on every page view
let cache: { at: number; newest: Promise<Release | undefined> } | undefined

/** The newest release if it is newer than the running one; null otherwise. */
export async function getAvailableUpdate(): Promise<AvailableUpdate | null> {
  const { version } = getBuildInfo()
  // `dev` and branch builds (v2027.1.0-2-gabc1234) have nothing to compare
  if (process.env.UPDATE_CHECK_ENABLED === 'false' || !VERSION.test(version)) return null

  if (!cache || Date.now() - cache.at >= CACHE_MS) {
    cache = { at: Date.now(), newest: fetchNewestRelease() }
  }
  const newest = await cache.newest
  if (!newest || compareVersions(newest.tag_name, version) <= 0) return null
  return { version: newest.tag_name, url: newest.html_url }
}
