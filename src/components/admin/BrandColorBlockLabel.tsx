'use client'

import { useEffect, useState } from 'react'
import { useFormFields } from '@payloadcms/ui'
import { HEX_PATTERN, ID_PATTERN, resolveRelationId } from '@/lib/lexical/brandColor/shared'

type PaletteColor = { id?: string | null; name?: string | null; hex?: string | null }

const paletteCache = new Map<string, Promise<PaletteColor[]>>()

function loadPaletteColors(paletteId: string | number): Promise<PaletteColor[]> {
  const key = String(paletteId)
  let cached = paletteCache.get(key)
  if (!cached) {
    cached = fetch(`/api/color-palettes/${encodeURIComponent(key)}?depth=0`, {
      credentials: 'include',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => (data?.colors ?? []) as PaletteColor[])
      .catch(() => [] as PaletteColor[])
    paletteCache.set(key, cached)
  }
  return cached
}

const chipStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  fontSize: 12,
  lineHeight: 1.4,
}

export const BrandColorBlockLabel: React.FC = () => {
  const paletteValue = useFormFields(([fields]) => fields.palette?.value)
  const colorId = useFormFields(([fields]) => fields.colorId?.value)
  const paletteId = resolveRelationId(paletteValue)
  const hasSelection =
    paletteId !== null && typeof colorId === 'string' && ID_PATTERN.test(colorId)

  const [loaded, setLoaded] = useState<{ name: string; hex: string } | null | undefined>(undefined)
  const color = hasSelection ? loaded : null

  useEffect(() => {
    if (paletteId === null || typeof colorId !== 'string' || !ID_PATTERN.test(colorId)) return
    let active = true
    void loadPaletteColors(paletteId).then((colors) => {
      if (!active) return
      const match = colors.find((c) => c.id === colorId)
      setLoaded(
        match?.hex && HEX_PATTERN.test(match.hex)
          ? { name: match.name ?? match.hex, hex: match.hex }
          : null,
      )
    })
    return () => {
      active = false
    }
  }, [paletteId, colorId])

  if (color === undefined) return <span style={chipStyle}>…</span>

  if (color === null) {
    return <span style={{ ...chipStyle, color: 'var(--theme-text-dim)' }}>Brand color (none)</span>
  }

  return (
    <span style={chipStyle}>
      <span
        aria-hidden
        style={{
          width: 12,
          height: 12,
          borderRadius: 3,
          border: '1px solid var(--theme-elevation-400)',
          backgroundColor: color.hex,
        }}
      />
      <span>{color.name}</span>
      <span style={{ fontFamily: 'monospace', color: 'var(--theme-text-dim)' }}>{color.hex}</span>
    </span>
  )
}
