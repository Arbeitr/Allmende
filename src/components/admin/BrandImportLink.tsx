import Link from 'next/link'
import type { ServerProps } from 'payload'
import { isSubAdminOrAbove } from '@/lib/access/roles'

export function BrandImportLink({ user }: Partial<ServerProps>) {
  if (!isSubAdminOrAbove(user)) return null

  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '0 0 1rem' }}>
      <Link
        href="/admin/collections/brands/import"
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
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
        Import Brand
      </Link>
    </div>
  )
}

export default BrandImportLink
