'use client'

import { useForm } from '@payloadcms/ui'
import type { UIFieldClientComponent } from 'payload'
import { GRID_FORMAT_PRESETS } from '@/lib/layout/grid-presets'

export const GridFormatPresetField: UIFieldClientComponent = ({ path }) => {
  const rowPath = path.replace(/\.[^.]+$/, '')
  const { dispatchFields, setModified } = useForm()

  const apply = (key: string) => {
    const preset = GRID_FORMAT_PRESETS.find((p) => p.key === key)
    if (!preset) return
    dispatchFields({ type: 'UPDATE', path: `${rowPath}.width`, value: preset.width })
    dispatchFields({ type: 'UPDATE', path: `${rowPath}.height`, value: preset.height })
    dispatchFields({ type: 'UPDATE', path: `${rowPath}.unit`, value: preset.unit })
    dispatchFields({ type: 'UPDATE', path: `${rowPath}.medium`, value: preset.medium })
    setModified(true)
  }

  return (
    <div className="field-type" style={{ marginBottom: 'var(--base)' }}>
      <label className="field-label" htmlFor={`${path}-preset`}>
        Format preset
      </label>
      <select
        id={`${path}-preset`}
        defaultValue=""
        onChange={(e) => {
          apply(e.target.value)
          e.target.value = ''
        }}
        style={{
          width: '100%',
          height: 'calc(var(--base) * 2)',
          padding: '0 calc(var(--base) * 0.5)',
          border: '1px solid var(--theme-elevation-150)',
          borderRadius: 'var(--style-radius-s, 3px)',
          background: 'var(--theme-input-bg, var(--theme-elevation-0))',
          color: 'var(--theme-text)',
        }}
      >
        <option value="">Choose a format to fill medium, size and unit…</option>
        {GRID_FORMAT_PRESETS.map((p) => (
          <option key={p.key} value={p.key}>
            {p.label}
          </option>
        ))}
      </select>
    </div>
  )
}
