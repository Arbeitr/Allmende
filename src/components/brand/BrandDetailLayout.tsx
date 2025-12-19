import Link from 'next/link'
import { IconArrowLeft, IconChevronLeft, IconChevronRight } from '@tabler/icons-react'

interface BrandDetailLayoutProps {
  brandSlug: string
  brandName: string
  pageTitle: string
  backLabel: string
  children: React.ReactNode
  prevPage?: { href: string; label: string } | null
  nextPage?: { href: string; label: string } | null
}

export function BrandDetailLayout({
  brandSlug,
  brandName,
  pageTitle,
  backLabel,
  children,
  prevPage,
  nextPage,
}: BrandDetailLayoutProps) {
  return (
    <div className="container py-8">
      {/* Breadcrumb */}
      <nav className="mb-6" aria-label="Breadcrumb">
        <ol className="flex items-center gap-2 text-sm text-muted-foreground">
          <li>
            <Link href="/brand" className="hover:text-foreground">
              Brand Portal
            </Link>
          </li>
          <li>/</li>
          <li>
            <Link href={`/brand/${brandSlug}`} className="hover:text-foreground">
              {brandName}
            </Link>
          </li>
          <li>/</li>
          <li className="text-foreground font-medium">{pageTitle}</li>
        </ol>
      </nav>

      {/* Back link */}
      <Link
        href={`/brand/${brandSlug}`}
        className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-6"
      >
        <IconArrowLeft className="mr-1 h-4 w-4" />
        {backLabel}
      </Link>

      {/* Page title */}
      <h1 className="text-3xl font-bold mb-8">{pageTitle}</h1>

      {/* Main content */}
      <main>{children}</main>

      {/* Prev/Next navigation */}
      {(prevPage || nextPage) && (
        <nav className="mt-16 pt-8 border-t flex items-center justify-between" aria-label="Page navigation">
          {prevPage ? (
            <Link
              href={prevPage.href}
              className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
            >
              <IconChevronLeft className="h-4 w-4" />
              <div className="text-left">
                <div className="text-xs uppercase tracking-wide">Zurück</div>
                <div className="font-medium text-foreground">{prevPage.label}</div>
              </div>
            </Link>
          ) : (
            <div />
          )}
          {nextPage ? (
            <Link
              href={nextPage.href}
              className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors text-right"
            >
              <div>
                <div className="text-xs uppercase tracking-wide">Weiter</div>
                <div className="font-medium text-foreground">{nextPage.label}</div>
              </div>
              <IconChevronRight className="h-4 w-4" />
            </Link>
          ) : (
            <div />
          )}
        </nav>
      )}
    </div>
  )
}
