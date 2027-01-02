'use client'

import { useEffect, useRef, useState } from 'react'
import { useField, useFormFields } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'

type PaletteColor = {
  id: string
  name: string
  hex: string
  shade?: string | null
}

export const MoodboardColorPicker: TextFieldClientComponent = ({ path }) => {
  const palettePath = path.replace(/\.colorId$/, '.colorPalette')

  const { value: colorId, setValue } = useField<string | null>({ path })
  const paletteValue = useFormFields(([fields]) => fields[palettePath]?.value)

  const resolveId = (val: unknown): string | number | null => {
    if (!val) return null
    if (typeof val === 'object' && val !== null && 'id' in val)
      return (val as { id: string | number }).id
    if (typeof val === 'string' || typeof val === 'number') return val
    return null
  }
  const paletteId = resolveId(paletteValue)

  const [loaded, setLoaded] = useState<{ id: string | number; colors: PaletteColor[] } | null>(null)
  const colors = loaded && loaded.id === paletteId ? loaded.colors : []
  const loading = !!paletteId && loaded?.id !== paletteId
  // Palette the current selection belongs to
  const selectionPaletteRef = useRef<string | number | null>(null)

  useEffect(() => {
    if (!paletteId) {
      selectionPaletteRef.current = null
      return
    }
    if (selectionPaletteRef.current !== null && selectionPaletteRef.current !== paletteId) {
      // palette changed — clear selection
      setValue(null)
    }
    selectionPaletteRef.current = paletteId

    let active = true
    fetch(`/api/color-palettes/${paletteId}?depth=0`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to fetch palette')
        return res.json()
      })
      .then((data) => {
        const valid: PaletteColor[] = (data.colors ?? []).filter(
          (c: PaletteColor) => c.id && c.hex,
        )
        if (active) setLoaded({ id: paletteId, colors: valid })
      })
      .catch(() => {
        if (active) setLoaded({ id: paletteId, colors: [] })
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paletteId])

  if (!paletteValue) {
    return (
      <p
        style={{
          color: 'var(--theme-text-dim)',
          fontSize: '12px',
          marginTop: '4px',
        }}
      >
        Select a Color Palette above to pick a single color highlight.
      </p>
    )
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            style={{
              width: 64,
              height: 52,
              borderRadius: 6,
              background: 'var(--theme-elevation-200)',
              opacity: 0.6,
            }}
          />
        ))}
      </div>
    )
  }

  const selected = colorId ? (colors.find((c) => c.id === colorId) ?? null) : null

  return (
    <div style={{ marginTop: '4px' }}>
      <p
        style={{
          fontSize: '12px',
          color: 'var(--theme-text-dim)',
          marginBottom: '8px',
        }}
      >
        Single Color{' '}
        <span style={{ opacity: 0.6 }}>
          (optional — leave unselected to show the full palette strip)
        </span>
      </p>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {/* "All" deselect tile */}
        <button
          type="button"
          aria-pressed={!colorId}
          title="Show full palette strip"
          onClick={() => setValue(null)}
          style={{
            width: 64,
            height: 52,
            borderRadius: 6,
            border: `2px solid ${!colorId ? 'var(--theme-success)' : 'var(--theme-elevation-400)'}`,
            background: 'var(--theme-elevation-100)',
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            padding: 0,
            outline: !colorId ? '2px solid var(--theme-success)' : 'none',
            outlineOffset: 1,
          }}
        >
          <div style={{ display: 'flex', gap: 2 }}>
            {colors.slice(0, 4).map((c, i) => (
              <div
                key={i}
                style={{ width: 10, height: 18, backgroundColor: c.hex, borderRadius: 2 }}
              />
            ))}
          </div>
          <span style={{ fontSize: '9px', color: 'var(--theme-text-dim)', lineHeight: 1 }}>
            All
          </span>
        </button>

        {/* Individual swatches */}
        {colors.map((color) => {
          const isSelected = colorId === color.id
          return (
            <button
              key={color.id}
              type="button"
              aria-pressed={isSelected}
              title={`${color.name}${color.shade ? ` (${color.shade})` : ''} — ${color.hex}`}
              onClick={() => setValue(isSelected ? null : color.id)}
              style={{
                width: 64,
                height: 52,
                borderRadius: 6,
                border: `2px solid ${isSelected ? 'var(--theme-success)' : 'var(--theme-elevation-400)'}`,
                backgroundColor: color.hex,
                cursor: 'pointer',
                position: 'relative',
                overflow: 'hidden',
                padding: 0,
                outline: isSelected ? '2px solid var(--theme-success)' : 'none',
                outlineOffset: 1,
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  background: 'rgba(0,0,0,0.6)',
                  padding: '2px 4px',
                  fontSize: '9px',
                  color: '#fff',
                  textAlign: 'center',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  lineHeight: '1.4',
                }}
              >
                {color.shade ?? color.name}
              </div>
            </button>
          )
        })}
      </div>

      {selected && (
        <p style={{ marginTop: '6px', fontSize: '11px', color: 'var(--theme-text-dim)' }}>
          {selected.name}
          {selected.shade && ` (${selected.shade})`} —{' '}
          <span style={{ fontFamily: 'monospace' }}>{selected.hex}</span>
        </p>
      )}
    </div>
  )
}
