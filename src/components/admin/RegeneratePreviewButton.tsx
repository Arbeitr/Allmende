'use client'

import { useState } from 'react'
import { useDocumentInfo } from '@payloadcms/ui'

/**
 * Admin UI field component showing preview generation status.
 * Server-side generation is not available - directs users to use Template Builder.
 */
export function RegeneratePreviewButton() {
  const { id } = useDocumentInfo()

  // Don't show for new documents (no ID yet)
  if (!id) {
    return (
      <div style={{ padding: '1rem 0' }}>
        <p style={{ color: 'var(--theme-elevation-500)', fontSize: '0.875rem' }}>
          Save the template first to generate a preview.
        </p>
      </div>
    )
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
          Preview Thumbnail
        </label>
        <p style={{ color: 'var(--theme-elevation-500)', fontSize: '0.75rem', margin: 0 }}>
          Previews are automatically generated when saving in the Template Builder.
        </p>
      </div>

      <a
        href={`/template-builder/${id}`}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.5rem 1rem',
          backgroundColor: 'var(--theme-elevation-50)',
          border: '1px solid var(--theme-elevation-150)',
          borderRadius: '4px',
          cursor: 'pointer',
          fontSize: '0.875rem',
          fontWeight: 500,
          color: 'var(--theme-text)',
          textDecoration: 'none',
          transition: 'all 0.15s ease',
        }}
        onMouseOver={(e) => {
          e.currentTarget.style.backgroundColor = 'var(--theme-elevation-100)'
        }}
        onMouseOut={(e) => {
          e.currentTarget.style.backgroundColor = 'var(--theme-elevation-50)'
        }}
      >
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
          <path d="M15 3h6v6" />
          <path d="M10 14L21 3" />
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
        </svg>
        Open in Template Builder
      </a>

      <p
        style={{
          marginTop: '0.75rem',
          color: 'var(--theme-elevation-400)',
          fontSize: '0.75rem',
        }}
      >
        Save in the Template Builder to generate or update the preview thumbnail.
      </p>
    </div>
  )
}

export default RegeneratePreviewButton
