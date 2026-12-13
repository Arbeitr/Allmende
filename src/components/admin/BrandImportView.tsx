'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { unzipSync, strFromU8 } from 'fflate'
import type { BrandExportManifest } from '@/lib/brand-export'
import { EXPORT_SCHEMA, EXPORT_VERSION } from '@/lib/brand-export'

type State = 'idle' | 'parsing' | 'ready' | 'importing' | 'done'

interface ImportStats {
  media: number
  colorPalettes: number
  typographySpecs: number
  logoSets: number
  iconographyGuidelines: number
  imageryGuidelines: number
  layoutSystems: number
  guidelines: number
  moodboards: number
  downloadableAssets: number
}

export function BrandImportView() {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [state, setState] = useState<State>('idle')
  const [error, setError] = useState<string | null>(null)
  const [manifest, setManifest] = useState<BrandExportManifest | null>(null)
  const [zipFile, setZipFile] = useState<File | null>(null)
  const [brandName, setBrandName] = useState('')
  const [brandSlug, setBrandSlug] = useState('')
  const [resultStats, setResultStats] = useState<ImportStats | null>(null)
  const [resultBrandId, setResultBrandId] = useState<string | null>(null)

  function slugify(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(
        /[äöüß]/g,
        (c) => (({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }) as Record<string, string>)[c] ?? c,
      )
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    setState('parsing')

    try {
      const buffer = new Uint8Array(await file.arrayBuffer())
      const entries = unzipSync(buffer)

      const manifestEntry = entries['manifest.json']
      if (!manifestEntry) throw new Error('manifest.json not found in ZIP')

      const parsed = JSON.parse(strFromU8(manifestEntry)) as BrandExportManifest

      if (parsed.schema !== EXPORT_SCHEMA || parsed.version !== EXPORT_VERSION) {
        throw new Error(
          `Incompatible format. Expected schema="${EXPORT_SCHEMA}" version="${EXPORT_VERSION}"`,
        )
      }

      setManifest(parsed)
      setZipFile(file)
      setBrandName(parsed.brand.name)
      setBrandSlug(slugify(parsed.brand.name))
      setState('ready')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse ZIP')
      setState('idle')
      // Reset file input so the same file can be re-selected after an error
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault()
    if (!zipFile || !manifest) return

    setState('importing')
    setError(null)

    try {
      const formData = new FormData()
      formData.append('file', zipFile)
      formData.append('brandName', brandName.trim())
      formData.append('brandSlug', brandSlug.trim())

      const response = await fetch('/api/brands/import', {
        method: 'POST',
        body: formData,
      })

      const data = (await response.json()) as {
        success?: boolean
        error?: string
        brandId?: string
        stats?: ImportStats
        details?: string[]
        failures?: { collection: string; name: string; error: string }[]
      }

      if (!response.ok || !data.success) {
        const lines = [
          ...(data.details ?? []),
          ...(data.failures ?? []).map((f) => `${f.collection} "${f.name}": ${f.error}`),
        ]
        throw new Error([data.error ?? 'Import failed', ...lines.slice(0, 10)].join('\n'))
      }

      setResultStats(data.stats ?? null)
      setResultBrandId(data.brandId ?? null)
      setState('done')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed')
      setState('ready')
    }
  }

  function handleReset() {
    setState('idle')
    setError(null)
    setManifest(null)
    setZipFile(null)
    setBrandName('')
    setBrandSlug('')
    setResultStats(null)
    setResultBrandId(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '0.5rem 0.75rem',
    border: '1px solid var(--theme-elevation-150)',
    borderRadius: '4px',
    backgroundColor: 'var(--theme-elevation-0)',
    color: 'var(--theme-text)',
    fontSize: '0.875rem',
  }

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '0.875rem',
    fontWeight: 500,
    marginBottom: '0.375rem',
    color: 'var(--theme-text)',
  }

  const sectionStyle: React.CSSProperties = {
    marginBottom: '1rem',
  }

  const buttonStyle = (primary = false, disabled = false): React.CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.5rem 1.25rem',
    backgroundColor: primary
      ? disabled
        ? 'var(--theme-elevation-200)'
        : 'var(--theme-success-500, #16a34a)'
      : 'var(--theme-elevation-50)',
    border: `1px solid ${primary ? 'transparent' : 'var(--theme-elevation-150)'}`,
    borderRadius: '4px',
    cursor: disabled ? 'not-allowed' : 'pointer',
    fontSize: '0.875rem',
    fontWeight: 500,
    color: primary ? '#fff' : 'var(--theme-text)',
    transition: 'all 0.15s ease',
    opacity: disabled ? 0.6 : 1,
  })

  return (
    <div style={{ maxWidth: '640px', padding: '2rem 0' }}>
      <h2
        style={{
          fontSize: '1.25rem',
          fontWeight: 600,
          marginBottom: '0.5rem',
          color: 'var(--theme-text)',
        }}
      >
        Import Brand
      </h2>
      <p
        style={{ color: 'var(--theme-elevation-500)', fontSize: '0.875rem', marginBottom: '2rem' }}
      >
        Import a brand from a ZIP file exported by this platform. A new brand will be created with
        re-uploaded media and remapped IDs.
      </p>

      {/* ── IDLE: file picker ── */}
      {(state === 'idle' || state === 'parsing') && (
        <div style={sectionStyle}>
          <label style={labelStyle}>Select export ZIP</label>
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip"
            disabled={state === 'parsing'}
            onChange={handleFileSelect}
            style={{
              ...inputStyle,
              padding: '0.375rem 0.5rem',
              cursor: state === 'parsing' ? 'not-allowed' : 'pointer',
            }}
          />
          {state === 'parsing' && (
            <p
              style={{
                marginTop: '0.5rem',
                color: 'var(--theme-elevation-500)',
                fontSize: '0.75rem',
              }}
            >
              Parsing ZIP…
            </p>
          )}
        </div>
      )}

      {/* ── READY: confirm form ── */}
      {(state === 'ready' || state === 'importing') && manifest && (
        <form onSubmit={handleImport}>
          <div
            style={{
              padding: '0.875rem 1rem',
              backgroundColor: 'var(--theme-elevation-50)',
              border: '1px solid var(--theme-elevation-150)',
              borderRadius: '4px',
              marginBottom: '1.5rem',
              fontSize: '0.8125rem',
              color: 'var(--theme-elevation-600)',
            }}
          >
            <strong
              style={{ display: 'block', marginBottom: '0.375rem', color: 'var(--theme-text)' }}
            >
              Export info
            </strong>
            Exported: {new Date(manifest.exportedAt).toLocaleString()} &nbsp;·&nbsp; Media files:{' '}
            {manifest.media.length} &nbsp;·&nbsp; ColorPalettes:{' '}
            {manifest.collections.colorPalettes.length} &nbsp;·&nbsp; TypographySpecs:{' '}
            {manifest.collections.typographySpecs.length} &nbsp;·&nbsp; LogoSets:{' '}
            {manifest.collections.logoSets.length}
          </div>

          <div style={sectionStyle}>
            <label style={labelStyle} htmlFor="brandName">
              Brand name
            </label>
            <input
              id="brandName"
              type="text"
              required
              value={brandName}
              onChange={(e) => {
                setBrandName(e.target.value)
                setBrandSlug(slugify(e.target.value))
              }}
              style={inputStyle}
            />
          </div>

          <div style={sectionStyle}>
            <label style={labelStyle} htmlFor="brandSlug">
              Slug
            </label>
            <input
              id="brandSlug"
              type="text"
              required
              value={brandSlug}
              onChange={(e) => setBrandSlug(e.target.value)}
              style={inputStyle}
            />
            <p
              style={{
                marginTop: '0.25rem',
                color: 'var(--theme-elevation-500)',
                fontSize: '0.75rem',
              }}
            >
              Must be unique. Used in URLs.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
            <button
              type="submit"
              disabled={state === 'importing' || !brandName.trim() || !brandSlug.trim()}
              style={buttonStyle(
                true,
                state === 'importing' || !brandName.trim() || !brandSlug.trim(),
              )}
            >
              {state === 'importing' ? 'Importing…' : 'Import Brand'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={state === 'importing'}
              style={buttonStyle(false, state === 'importing')}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* ── DONE ── */}
      {state === 'done' && resultStats && (
        <div>
          <div
            style={{
              padding: '1rem',
              backgroundColor: 'var(--theme-success-50, #f0fdf4)',
              border: '1px solid var(--theme-success-200, #bbf7d0)',
              borderRadius: '4px',
              marginBottom: '1.5rem',
            }}
          >
            <strong
              style={{
                display: 'block',
                marginBottom: '0.5rem',
                color: 'var(--theme-success-700, #15803d)',
              }}
            >
              Import complete
            </strong>
            <ul
              style={{
                margin: 0,
                padding: '0 0 0 1.25rem',
                fontSize: '0.875rem',
                color: 'var(--theme-elevation-700)',
                lineHeight: 1.8,
              }}
            >
              <li>Media files: {resultStats.media}</li>
              <li>Color palettes: {resultStats.colorPalettes}</li>
              <li>Typography specs: {resultStats.typographySpecs}</li>
              <li>Logo sets: {resultStats.logoSets}</li>
              <li>Iconography guidelines: {resultStats.iconographyGuidelines}</li>
              <li>Imagery guidelines: {resultStats.imageryGuidelines}</li>
              <li>Layout systems: {resultStats.layoutSystems}</li>
              <li>Guidelines: {resultStats.guidelines}</li>
              <li>Moodboards: {resultStats.moodboards}</li>
              <li>Downloadable assets: {resultStats.downloadableAssets}</li>
            </ul>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            {resultBrandId && (
              <button
                onClick={() => router.push(`/admin/collections/brands/${resultBrandId}`)}
                style={buttonStyle(true)}
              >
                Open Brand
              </button>
            )}
            <button onClick={handleReset} style={buttonStyle()}>
              Import another
            </button>
          </div>
        </div>
      )}

      {/* ── Error ── */}
      {error && (
        <p
          style={{
            marginTop: '1rem',
            padding: '0.75rem 1rem',
            backgroundColor: 'var(--theme-error-50, #fef2f2)',
            border: '1px solid var(--theme-error-200, #fecaca)',
            borderRadius: '4px',
            color: 'var(--theme-error-700, #b91c1c)',
            fontSize: '0.875rem',
            whiteSpace: 'pre-line',
          }}
        >
          {error}
        </p>
      )}
    </div>
  )
}

export default BrandImportView
