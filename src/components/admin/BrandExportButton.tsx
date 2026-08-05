'use client'

import { useState } from 'react'
import { useDocumentInfo } from '@payloadcms/ui'

export function BrandExportButton() {
  const { id } = useDocumentInfo()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!id) {
    return (
      <div style={{ padding: '1rem 0' }}>
        <p style={{ color: 'var(--theme-elevation-500)', fontSize: '0.875rem' }}>
          Save the brand first to enable export.
        </p>
      </div>
    )
  }

  async function handleExport() {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch(`/api/brands/${id}/export`)
      if (!response.ok) {
        const data = (await response.json()) as { error?: string }
        throw new Error(data.error ?? 'Export failed')
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const disposition = response.headers.get('Content-Disposition') ?? ''
      const match = disposition.match(/filename="([^"]+)"/)
      a.download = match?.[1] ?? `brand-export.zip`
      a.href = url
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ padding: '1rem 0' }}>
      <div style={{ marginBottom: '0.5rem' }}>
        <label
          style={{
            display: 'block',
            fontSize: '0.875rem',
            fontWeight: 500,
            marginBottom: '0.25rem',
          }}
        >
          Export Brand
        </label>
        <p style={{ color: 'var(--theme-elevation-500)', fontSize: '0.75rem', margin: 0 }}>
          Download a ZIP bundle containing all brand data and assets. Excludes templates and
          component libraries.
        </p>
      </div>

      <button
        onClick={handleExport}
        disabled={loading}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.5rem 1rem',
          backgroundColor: loading ? 'var(--theme-elevation-100)' : 'var(--theme-elevation-50)',
          border: '1px solid var(--theme-elevation-150)',
          borderRadius: '4px',
          cursor: loading ? 'not-allowed' : 'pointer',
          fontSize: '0.875rem',
          fontWeight: 500,
          color: 'var(--theme-text)',
          transition: 'all 0.15s ease',
        }}
      >
        {loading ? (
          <>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ animation: 'spin 1s linear infinite' }}
            >
              <path d="M21 12a9 9 0 1 1-6.219-8.56" />
            </svg>
            Exporting…
          </>
        ) : (
          <>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Download ZIP
          </>
        )}
      </button>

      {error && (
        <p
          style={{
            marginTop: '0.5rem',
            color: 'var(--theme-error-500, #dc2626)',
            fontSize: '0.75rem',
          }}
        >
          {error}
        </p>
      )}

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

export default BrandExportButton
