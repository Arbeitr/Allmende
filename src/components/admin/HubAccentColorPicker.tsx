'use client'

import { useEffect, useState } from 'react'
import { useDocumentInfo, useField } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'

type PaletteColor = { name: string; hex: string; shade?: string | null }

export const HubAccentColorPicker: TextFieldClientComponent = ({ path }) => {
  const { value, setValue } = useField<string | null>({ path })
  const { id } = useDocumentInfo()
  const [loaded, setLoaded] = useState<{ id: string | number; colors: PaletteColor[] } | null>(null)
  const loading = !!id && loaded?.id !== id
  const colors = loaded && loaded.id === id ? loaded.colors : []

  useEffect(() => {
    if (!id) return
    let cancelled = false
    fetch(`/api/color-palettes?where[brand][equals]=${id}&limit=50&depth=0`)
      .then((res) => (res.ok ? res.json() : { docs: [] }))
      .then((data: { docs: { colors?: PaletteColor[] }[] }) => {
        if (cancelled) return
        const seen = new Set<string>()
        const all = data.docs
          .flatMap((p) => p.colors ?? [])
          .filter((c) => {
            const hex = c.hex?.toLowerCase()
            if (!hex || !/^#[0-9a-f]{6}$/.test(hex) || seen.has(hex)) return false
            seen.add(hex)
            return true
          })
        setLoaded({ id, colors: all })
      })
      .catch(() => !cancelled && setLoaded({ id, colors: [] }))
    return () => {
      cancelled = true
    }
  }, [id])

  if (!id) {
    return (
      <p style={{ color: 'var(--theme-text-dim)', fontSize: 12, marginTop: 4 }}>
        Save the brand and add color palettes to pick an accent color.
      </p>
    )
  }

  const swatch = (selected: boolean): React.CSSProperties => ({
    width: 52,
    height: 40,
    borderRadius: 6,
    padding: 0,
    cursor: 'pointer',
    border: `2px solid ${selected ? 'var(--theme-success)' : 'var(--theme-elevation-400)'}`,
    outline: selected ? '2px solid var(--theme-success)' : 'none',
    outlineOffset: 1,
  })

  return (
    <div style={{ marginTop: 4 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          aria-pressed={!value}
          title="Automatic"
          onClick={() => setValue(null)}
          style={{
            ...swatch(!value),
            background: 'var(--theme-elevation-100)',
            fontSize: 10,
            color: 'var(--theme-text-dim)',
          }}
        >
          Auto
        </button>
        {colors.map((c) => (
          <button
            key={c.hex}
            type="button"
            aria-pressed={value?.toLowerCase() === c.hex.toLowerCase()}
            title={`${c.name}${c.shade ? ` (${c.shade})` : ''} — ${c.hex}`}
            onClick={() => setValue(c.hex)}
            style={{ ...swatch(value?.toLowerCase() === c.hex.toLowerCase()), backgroundColor: c.hex }}
          />
        ))}
      </div>
      {loading && <p style={{ fontSize: 11, color: 'var(--theme-text-dim)' }}>Loading…</p>}
      {value && (
        <p style={{ marginTop: 6, fontSize: 11, color: 'var(--theme-text-dim)' }}>
          <span style={{ fontFamily: 'monospace' }}>{value}</span>
        </p>
      )}
    </div>
  )
}
