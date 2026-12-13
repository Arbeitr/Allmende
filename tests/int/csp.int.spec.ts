import { describe, it, expect } from 'vitest'
import { buildCsp, cspHeaderName, isCspReportOnly } from '@/lib/csp'

const scriptSrc = (csp: string) => csp.split('; ').find((d) => d.startsWith('script-src'))!

describe('buildCsp', () => {
  it('uses a nonce and no unsafe script sources in production', () => {
    const src = scriptSrc(buildCsp({ nonce: 'abc' }))
    expect(src).toContain("'nonce-abc'")
    expect(src).not.toContain('unsafe-inline')
    expect(src).not.toContain('unsafe-eval')
  })

  it('allows eval only in development', () => {
    expect(scriptSrc(buildCsp({ nonce: 'abc', isDev: true }))).toContain("'unsafe-eval'")
  })

  it('keeps the WordPress URL in connect-src', () => {
    expect(buildCsp({ nonce: 'abc', wordpressUrl: 'https://wp.example' })).toMatch(
      /connect-src [^;]*https:\/\/wp\.example/,
    )
  })
})

describe('report-only flag', () => {
  it('enforces by default and is report-only only with CSP_REPORT_ONLY=true', () => {
    expect(isCspReportOnly({})).toBe(false)
    expect(isCspReportOnly({ CSP_REPORT_ONLY: 'true' })).toBe(true)
    expect(cspHeaderName(true)).toBe('Content-Security-Policy-Report-Only')
    expect(cspHeaderName(false)).toBe('Content-Security-Policy')
  })
})
