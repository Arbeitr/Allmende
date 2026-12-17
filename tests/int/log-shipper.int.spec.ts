import { afterEach, describe, expect, it, vi } from 'vitest'
import { logShipperStream } from '@/lib/log-shipper'

describe('log shipper', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    delete process.env.GLITCHTIP_DSN
  })

  it('sends masked warn+ lines as a structured-log envelope', async () => {
    vi.useFakeTimers()
    process.env.GLITCHTIP_DSN = 'https://key@tracker.example.com/1'
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)

    logShipperStream.write(
      JSON.stringify({
        level: 'error',
        time: '2026-01-01T00:00:00.000Z',
        msg: 'failed for a@b.de',
        module: 'x',
        err: { type: 'Error', message: 'boom' },
      }),
    )
    logShipperStream.write(JSON.stringify({ level: 'info', msg: 'ignored' }))
    await vi.advanceTimersByTimeAsync(5000)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://tracker.example.com/api/1/envelope/')
    const [, header, payload] = init.body.split('\n')
    expect(JSON.parse(header).type).toBe('log')
    const items = JSON.parse(payload).items
    expect(items).toHaveLength(1)
    expect(items[0].body).toBe('failed for [email]')
    expect(items[0].attributes['error.message'].value).toBe('boom')
  })
})
