// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const release = (tag_name: string, extra: Record<string, boolean> = {}) => ({
  tag_name,
  html_url: `https://github.com/Arbeitr/Allmende/releases/tag/${tag_name}`,
  draft: false,
  prerelease: false,
  ...extra,
})

const fetchMock = vi.fn()
const answer = (releases: unknown[]) =>
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(releases)))

/** A fresh module, so that every test starts with an empty cache. */
async function load(version: string) {
  vi.stubEnv('APP_VERSION', version)
  vi.resetModules()
  return (await import('@/lib/update-check')).getAvailableUpdate
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('getAvailableUpdate', () => {
  it('finds the highest published release, comparing numbers', async () => {
    answer([
      release('v2027.1.9'),
      release('v2027.1.10'),
      release('v2027.2.0', { draft: true }),
      release('v2027.3.0', { prerelease: true }),
      release('wordpress-plugins-2027-01-01'),
    ])
    const getAvailableUpdate = await load('v2027.1.2')
    expect(await getAvailableUpdate()).toEqual({
      version: 'v2027.1.10',
      url: 'https://github.com/Arbeitr/Allmende/releases/tag/v2027.1.10',
    })
  })

  it('reports nothing on the newest release', async () => {
    answer([release('v2027.1.10'), release('v2026.12.3')])
    expect(await (await load('v2027.1.10'))()).toBeNull()
  })

  it('does not ask GitHub for dev or branch builds, or when disabled', async () => {
    expect(await (await load('dev'))()).toBeNull()
    expect(await (await load('v2027.1.0-2-gabc1234'))()).toBeNull()
    vi.stubEnv('UPDATE_CHECK_ENABLED', 'false')
    expect(await (await load('v2027.1.0'))()).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('stays silent on failure and asks again only after six hours', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    fetchMock.mockRejectedValue(new Error('offline'))
    const getAvailableUpdate = await load('v2027.1.0')
    expect(await getAvailableUpdate()).toBeNull()

    answer([release('v2027.1.1')])
    vi.advanceTimersByTime(60 * 60 * 1000)
    expect(await getAvailableUpdate()).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(5 * 60 * 60 * 1000)
    expect(await getAvailableUpdate()).toMatchObject({ version: 'v2027.1.1' })
  })
})
