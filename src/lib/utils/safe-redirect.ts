const WORDPRESS_SENTINEL = 'wordpress'
const FALLBACK = '/'

/** Returns a same-origin path (or the `wordpress` sentinel) safe to pass to router.push. */
export function getSafeRedirect(raw: string | null | undefined): string {
  if (!raw) return FALLBACK
  if (raw === WORDPRESS_SENTINEL) return raw

  // Browsers strip tabs/newlines from URLs, so "/\t/evil.com" would become "//evil.com".
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return FALLBACK
  if (!raw.startsWith('/') || raw.startsWith('//')) return FALLBACK

  try {
    const base = 'http://localhost'
    if (new URL(raw, base).origin !== base) return FALLBACK
  } catch {
    return FALLBACK
  }

  return raw
}
