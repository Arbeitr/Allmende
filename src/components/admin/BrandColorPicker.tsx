'use client'

import { useEffect, useState } from 'react'
import { useDocumentForm, useDocumentInfo, useField } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'
import {
  HEX_PATTERN,
  ID_PATTERN,
  isValidId,
  resolveRelationId,
} from '@/lib/lexical/brandColor/shared'

type Palette = {
  id: string | number
  name: string
  colors?: { id?: string | null; name?: string | null; hex?: string | null }[] | null
}

export const BrandColorPicker: TextFieldClientComponent = ({ path }) => {
  const palettePath = path.replace(/colorId$/, 'palette')

  const { value: colorId, setValue: setColorId } = useField<string | null>({ path })
  const { value: paletteValue, setValue: setPalette } = useField<unknown>({ path: palettePath })
  const selectedPaletteId = resolveRelationId(paletteValue)

  const { id: docId, collectionSlug } = useDocumentInfo()
  const { fields: parentFields } = useDocumentForm()
  const brandId =
    collectionSlug === 'brands' ? docId : resolveRelationId(parentFields?.brand?.value)

  const requestedBrand = isValidId(brandId) ? String(brandId) : null
  const [loaded, setLoaded] = useState<{ brand: string; palettes: Palette[] } | null>(null)
  const palettes = loaded && loaded.brand === requestedBrand ? loaded.palettes : []
  const loading = requestedBrand !== null && loaded?.brand !== requestedBrand

  useEffect(() => {
    if (requestedBrand === null) return
    const controller = new AbortController()
    fetch(
      `/api/color-palettes?where[brand][equals]=${encodeURIComponent(requestedBrand)}&depth=0&limit=50&sort=name`,
      { credentials: 'include', signal: controller.signal },
    )
      .then((res) => (res.ok ? res.json() : { docs: [] }))
      .then((data) => setLoaded({ brand: requestedBrand, palettes: data.docs ?? [] }))
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ brand: requestedBrand, palettes: [] })
      })
    return () => controller.abort()
  }, [requestedBrand])

  if (!isValidId(brandId)) {
    return (
      <p style={{ color: 'var(--theme-text-dim)', fontSize: 12 }}>
        {collectionSlug === 'brands'
          ? 'Save the brand first to pick one of its colors.'
          : 'Select a brand on this document first to pick one of its colors.'}
      </p>
    )
  }

  if (loading) return <p style={{ color: 'var(--theme-text-dim)', fontSize: 12 }}>Loading…</p>

  const usable = palettes
    .map((p) => ({
      ...p,
      colors: (p.colors ?? []).filter(
        (c) => c.id && ID_PATTERN.test(c.id) && c.hex && HEX_PATTERN.test(c.hex),
      ),
    }))
    .filter((p) => p.colors.length > 0)

  if (usable.length === 0) {
    return (
      <p style={{ color: 'var(--theme-text-dim)', fontSize: 12 }}>
        This brand has no color palettes yet.
      </p>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {usable.map((palette) => (
        <div key={palette.id}>
          <p style={{ fontSize: 12, color: 'var(--theme-text-dim)', marginBottom: 8 }}>
            {palette.name}
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {palette.colors.map((color) => {
              const isSelected = selectedPaletteId === palette.id && colorId === color.id
              return (
                <button
                  key={color.id}
                  type="button"
                  aria-pressed={isSelected}
                  title={`${color.name ?? ''} — ${color.hex}`}
                  onClick={() => {
                    setPalette(palette.id)
                    setColorId(color.id!)
                  }}
                  style={{
                    width: 84,
                    height: 56,
                    borderRadius: 6,
                    border: `2px solid ${isSelected ? 'var(--theme-success)' : 'var(--theme-elevation-400)'}`,
                    backgroundColor: color.hex!,
                    cursor: 'pointer',
                    position: 'relative',
                    overflow: 'hidden',
                    padding: 0,
                    outline: isSelected ? '2px solid var(--theme-success)' : 'none',
                    outlineOffset: 1,
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      background: 'rgba(0,0,0,0.6)',
                      padding: '2px 4px',
                      fontSize: 10,
                      color: '#fff',
                      textAlign: 'center',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {color.name}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
