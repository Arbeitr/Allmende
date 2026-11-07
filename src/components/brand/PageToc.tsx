'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'

export interface NavSection {
  id: string
  label: string
  icon?: React.ReactNode
  /** If provided, renders as Link instead of scroll button */
  href?: string
}

interface PageTocProps {
  sections: NavSection[]
}

export function PageToc({ sections }: PageTocProps) {
  const t = useTranslations('brand.toc')
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(true)
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? '')

  const isLinkMode = sections.every((s) => s.href)

  useEffect(() => {
    if (isLinkMode) {
      const active = sections.find((s) => s.href && pathname === s.href)
      if (active) setActiveId(active.id)
      return
    }

    if (sections.length === 0) return

    const getActive = (): string => {
      const threshold = window.innerHeight * 0.25
      let active = sections[0]?.id ?? ''
      for (const { id } of sections) {
        const el = document.getElementById(id)
        if (!el) continue
        if (el.getBoundingClientRect().top <= threshold) active = id
      }
      return active
    }

    let rafId: number
    const onScroll = () => {
      cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => setActiveId(getActive()))
    }

    setActiveId(getActive())
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(rafId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLinkMode, pathname])

  const scrollTo = (id: string) => {
    // Collapse first so the layout shift (ToC height removed) happens before we
    // measure the target's position. Scroll after the 200ms CSS transition.
    setIsOpen(false)
    setTimeout(() => {
      const el = document.getElementById(id)
      if (!el) return
      const top = el.getBoundingClientRect().top + window.scrollY - 80
      window.scrollTo({ top, behavior: 'smooth' })
    }, 220)
  }

  if (sections.length < 2) return null

  return (
    <div className="lg:hidden mb-8 rounded-lg border bg-card text-sm">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2">
        <span className="font-semibold">{t('contents')}</span>
        <button
          onClick={() => setIsOpen((prev) => !prev)}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          aria-expanded={isOpen}
        >
          [{isOpen ? t('hide') : t('show')}]
        </button>
      </div>

      {/* Section list */}
      <div
        className={cn(
          'overflow-hidden transition-all duration-200',
          isOpen ? 'max-h-[500px]' : 'max-h-0',
        )}
      >
        <ol className="px-3 pb-3 space-y-1 list-none">
          {sections.map((section, index) => {
            const isActive = section.id === activeId
            const itemClass = cn(
              'block w-full text-left rounded px-1 py-0.5 transition-colors',
              isActive ? 'font-semibold' : 'text-muted-foreground hover:text-foreground',
            )
            const itemStyle = isActive
              ? { color: 'var(--brand-primary, var(--primary))' }
              : undefined
            const label = (
              <>
                <span className="mr-1.5 text-muted-foreground">{index + 1}.</span>
                {section.label}
              </>
            )

            return (
              <li key={section.id}>
                {section.href ? (
                  <Link href={section.href} className={itemClass} style={itemStyle}>
                    {label}
                  </Link>
                ) : (
                  <button
                    onClick={() => scrollTo(section.id)}
                    className={cn(itemClass, 'cursor-pointer')}
                    style={itemStyle}
                  >
                    {label}
                  </button>
                )}
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
