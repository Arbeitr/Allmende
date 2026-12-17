export type PhpSecurityStatus = 'patched' | 'vulnerable' | 'eol' | 'unverified' | 'unknown'

// Minimum releases fixing CVE-2026-109618 / CVE-2026-109619
export const PHP_FIXED_VERSIONS: Record<string, string> = {
  '8.2': '8.2.35',
  '8.3': '8.3.36',
  '8.4': '8.4.27',
  '8.5': '8.5.12',
}

function compareVersions(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

export function assessPhpVersion(version: string | null | undefined): PhpSecurityStatus {
  if (!version) return 'unknown'

  const match = /^(\d+)\.(\d+)\.(\d+)(.*)$/.exec(version.trim())
  if (!match) return 'unknown'

  const [, major, minor, patch, suffix] = match
  const current = [Number(major), Number(minor), Number(patch)]

  if (compareVersions(current, [8, 2]) < 0) return 'eol'

  const fixed = PHP_FIXED_VERSIONS[`${major}.${minor}`]
  if (!fixed) return 'unknown'

  // Distro builds backport fixes without bumping the upstream version
  if (/ubuntu|deb/i.test(suffix) && !/sury/i.test(suffix)) return 'unverified'

  return compareVersions(current, fixed.split('.').map(Number)) >= 0 ? 'patched' : 'vulnerable'
}
