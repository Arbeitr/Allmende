export const HEX_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
export const ID_PATTERN = /^[\w-]{1,64}$/

export type BrandColorEntry = {
  name: string
  hex: string
  paletteName: string
}

export type BrandColorMap = Record<string, BrandColorEntry>

type PaletteLike = {
  id: string | number
  name?: string | null
  colors?: { id?: string | null; name?: string | null; hex?: string | null }[] | null
}

export function isValidId(value: unknown): value is string | number {
  return (
    (typeof value === 'number' && Number.isFinite(value)) ||
    (typeof value === 'string' && ID_PATTERN.test(value))
  )
}

export function colorKey(paletteId: string | number, colorId: string): string {
  return `${paletteId}:${colorId}`
}

/** Accepts a raw ID or a populated relationship object. */
export function resolveRelationId(value: unknown): string | number | null {
  const raw =
    value && typeof value === 'object' && 'id' in value ? (value as { id: unknown }).id : value
  return isValidId(raw) ? raw : null
}

export function buildBrandColorMap(palettes: PaletteLike[]): BrandColorMap {
  const map: BrandColorMap = {}
  for (const palette of palettes) {
    if (!isValidId(palette.id)) continue
    for (const color of palette.colors ?? []) {
      if (!color.id || !ID_PATTERN.test(color.id)) continue
      if (!color.hex || !HEX_PATTERN.test(color.hex)) continue
      map[colorKey(palette.id, color.id)] = {
        name: color.name ?? color.hex,
        hex: color.hex,
        paletteName: palette.name ?? '',
      }
    }
  }
  return map
}
