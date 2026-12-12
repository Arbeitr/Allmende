import type { ColorPalette } from '@/payload-types'

/**
 * Pick the most usable accent color from a list of hex strings.
 * Prefers mid-lightness (25–75%), high-saturation colors.
 * Falls back progressively to avoid white/black extremes.
 */
export function pickAccentHex(hexList: string[]): string | undefined {
  const toHsl = (hex: string) => {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return null
    const r = parseInt(hex.slice(1, 3), 16) / 255
    const g = parseInt(hex.slice(3, 5), 16) / 255
    const b = parseInt(hex.slice(5, 7), 16) / 255
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const l = (max + min) / 2
    const d = max - min
    const s = d === 0 ? 0 : l > 0.5 ? d / (2 - max - min) : d / (max + min)
    return { s, l }
  }

  // Pass 1: good saturation + mid lightness (ideal accent range)
  const candidates = hexList
    .map((hex) => ({ hex, hsl: toHsl(hex) }))
    .filter((c) => c.hsl && c.hsl.s > 0.2 && c.hsl.l > 0.25 && c.hsl.l < 0.75)
    .sort((a, b) => b.hsl!.s - a.hsl!.s) // prefer most saturated
  if (candidates[0]) return candidates[0].hex

  // Pass 2: any non-extreme lightness
  for (const hex of hexList) {
    const hsl = toHsl(hex)
    if (hsl && hsl.l > 0.15 && hsl.l < 0.85) return hex
  }

  return hexList[0]
}

/** Brand accent used for `--brand-primary`: best color of primary palettes, else of all palettes. */
export function pickBrandAccent(palettes: ColorPalette[]): string | undefined {
  const hexOf = (list: ColorPalette[]) =>
    list.flatMap((p) => (p.colors ?? []).map((c) => c.hex).filter(Boolean)) as string[]

  const sorted = [...palettes].sort(
    (a, b) => (a.type === 'primary' ? 0 : 1) - (b.type === 'primary' ? 0 : 1),
  )
  const primaryHex = hexOf(sorted.filter((p) => p.type === 'primary'))
  // Only fall back to all palettes if primary has no usable color
  return (primaryHex.length ? pickAccentHex(primaryHex) : undefined) ?? pickAccentHex(hexOf(sorted))
}

/** Editor-selected hub accent if valid, otherwise the automatic pick. */
export function resolveBrandAccent(
  brand: { hubHero?: { accentColor?: string | null } | null },
  palettes: ColorPalette[],
): string | undefined {
  const chosen = brand.hubHero?.accentColor
  return chosen && /^#[0-9a-f]{6}$/i.test(chosen) ? chosen : pickBrandAccent(palettes)
}
