'use client'

import { IconArrowLeft, IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { BrandLink } from '@/components/brand/BrandLink'
import { SectionNav, type SectionNavItem } from '@/components/brand/SectionNav'

interface BrandDetailLayoutProps {
  brandSlug: string
  brandName: string
  pageTitle: string
  backLabel: string
  children: React.ReactNode
  prevPage?: { href: string; label: string } | null
  nextPage?: { href: string; label: string } | null
  navSections?: SectionNavItem[]
}

export function BrandDetailLayout({
  brandSlug,
  brandName,
  pageTitle,
  backLabel,
  children,
  prevPage,
  nextPage,
  navSections,
}: BrandDetailLayoutProps) {
  return (
    <div className="container py-8">
      {/* Breadcrumb */}
      <nav className="mb-6" aria-label="Breadcrumb">
        <ol className="flex items-center gap-2 text-sm text-muted-foreground">
          <li>
            <BrandLink href="/brand" className="hover:text-foreground">
              Brand Portal
            </BrandLink>
          </li>
          <li>/</li>
          <li>
            <BrandLink href={`/brand/${brandSlug}`} className="hover:text-foreground">
              {brandName}
            </BrandLink>
          </li>
          <li>/</li>
          <li className="font-medium" style={{ color: 'var(--brand-primary, var(--foreground))' }}>
            {pageTitle}
          </li>
        </ol>
      </nav>

      {/* Back link */}
      <BrandLink
        href={`/brand/${brandSlug}`}
        className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-6"
      >
        <IconArrowLeft className="mr-1 h-4 w-4" />
        {backLabel}
      </BrandLink>

      {/* Page title */}
      <h1
        className="text-3xl font-bold mb-8 pl-3"
        style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
      >
        {pageTitle}
      </h1>

      {/* Main content */}
      <main>{children}</main>

      {/* Right-side section navigator */}
      {navSections && navSections.length > 1 && <SectionNav sections={navSections} />}

      {/* Prev/Next navigation */}
      {(prevPage || nextPage) && (
        <nav
          className="mt-16 pt-8 border-t flex items-center justify-between"
          aria-label="Page navigation"
        >
          {prevPage ? (
            <BrandLink
              href={prevPage.href}
              className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
            >
              <IconChevronLeft className="h-4 w-4" style={{ color: 'var(--brand-primary)' }} />
              <div className="text-left">
                <div
                  className="text-xs uppercase tracking-wide"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  Zurück
                </div>
                <div className="font-medium text-foreground">{prevPage.label}</div>
              </div>
            </BrandLink>
          ) : (
            <div />
          )}
          {nextPage ? (
            <BrandLink
              href={nextPage.href}
              className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors text-right"
            >
              <div>
                <div
                  className="text-xs uppercase tracking-wide"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  Weiter
                </div>
                <div className="font-medium text-foreground">{nextPage.label}</div>
              </div>
              <IconChevronRight className="h-4 w-4" style={{ color: 'var(--brand-primary)' }} />
            </BrandLink>
          ) : (
            <div />
          )}
        </nav>
      )}
    </div>
  )
}
