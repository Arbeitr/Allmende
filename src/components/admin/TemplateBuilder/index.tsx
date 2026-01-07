'use client'

import { useDocumentInfo } from '@payloadcms/ui'

export function TemplateBuilder() {
  const { id } = useDocumentInfo()

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '400px',
        padding: '2rem',
        gap: '1rem',
      }}
    >
      <h2 style={{ margin: 0, fontSize: '1.5rem' }}>Visual Builder</h2>
      <p style={{ margin: 0, color: 'var(--theme-elevation-500)' }}>
        Template ID: {id}
      </p>
      <p style={{ margin: 0, color: 'var(--theme-elevation-500)', textAlign: 'center' }}>
        Use the frontend template builder at{' '}
        <a
          href={`/template-builder/${id}`}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: 'var(--theme-success-500)' }}
        >
          /template-builder/{id}
        </a>{' '}
        for full editing capabilities.
      </p>
    </div>
  )
}

export default TemplateBuilder
