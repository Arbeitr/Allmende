import { describe, it, expect } from 'vitest'
import { getSafeRedirect } from '@/lib/utils/safe-redirect'

describe('getSafeRedirect', () => {
  it.each(['/', '/dashboard', '/brand/acme?tab=1#top', '/my-creations/5/edit'])(
    'allows internal path %s',
    (value) => {
      expect(getSafeRedirect(value)).toBe(value)
    },
  )

  it('keeps the wordpress sentinel', () => {
    expect(getSafeRedirect('wordpress')).toBe('wordpress')
  })

  it.each([
    'https://evil.example',
    'http://evil.example/path',
    '//evil.example',
    '/\\evil.example',
    '\\\\evil.example',
    '/\t/evil.example',
    '/\n/evil.example',
    'javascript:alert(1)',
    'evil.example',
    'dashboard',
  ])('falls back to / for %j', (value) => {
    expect(getSafeRedirect(value)).toBe('/')
  })

  it.each([null, undefined, ''])('falls back to / for %j', (value) => {
    expect(getSafeRedirect(value)).toBe('/')
  })
})
