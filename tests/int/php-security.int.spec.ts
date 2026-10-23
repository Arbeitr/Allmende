import { describe, it, expect } from 'vitest'
import { assessPhpVersion, PHP_FIXED_VERSIONS } from '@/lib/utils/php-security'

describe('assessPhpVersion', () => {
  it.each(Object.values(PHP_FIXED_VERSIONS))('treats fixed release %s as patched', (fixed) => {
    expect(assessPhpVersion(fixed)).toBe('patched')
  })

  it.each(['8.2.34', '8.3.35', '8.4.26', '8.5.11'])('flags %s as vulnerable', (version) => {
    expect(assessPhpVersion(version)).toBe('vulnerable')
  })

  it('treats newer patch releases as patched', () => {
    expect(assessPhpVersion('8.4.30')).toBe('patched')
  })

  it.each(['7.4.33', '8.0.30', '8.1.31'])('flags %s as end-of-life', (version) => {
    expect(assessPhpVersion(version)).toBe('eol')
  })

  it('marks distro builds as unverified', () => {
    expect(assessPhpVersion('8.3.6-0ubuntu0.24.04.5')).toBe('unverified')
    expect(assessPhpVersion('8.2.29-1~deb12u1')).toBe('unverified')
  })

  it('judges Sury builds by their upstream version', () => {
    expect(assessPhpVersion('8.4.27-1+ubuntu24.04.1+deb.sury.org+1')).toBe('patched')
    expect(assessPhpVersion('8.4.26-1+ubuntu24.04.1+deb.sury.org+1')).toBe('vulnerable')
  })

  it.each([null, undefined, '', 'garbage', '9.0.0'])('returns unknown for %s', (version) => {
    expect(assessPhpVersion(version)).toBe('unknown')
  })
})
