'use client'

import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { IconMenu2 } from '@tabler/icons-react'
import { cn } from '@/lib/utils'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'

export interface NavSection {
  id: string
  label: string
  icon?: React.ReactNode
  /** If provided, renders as Link instead of scroll button */
  href?: string
}

interface SidebarNavProps {
  sections: NavSection[]
  /** Brand name to display in mobile header */
  brandName?: string
  className?: string
}

export function SidebarNav({ sections, brandName, className }: SidebarNavProps) {
  const pathname = usePathname()
  const [activeSection, setActiveSection] = useState<string>(sections[0]?.id || '')
  const [isOpen, setIsOpen] = useState(false)
  const observerRef = useRef<IntersectionObserver | null>(null)

  // Check if we're in link mode (all sections have hrefs) or scroll-spy mode
  const isLinkMode = sections.every((s) => s.href)

  useEffect(() => {
    // In link mode, set active based on pathname
    if (isLinkMode) {
      const activeItem = sections.find((s) => s.href && pathname.includes(s.href))
      if (activeItem) {
        setActiveSection(activeItem.id)
      }
      return
    }

    // Scroll-spy mode: Create intersection observer
    observerRef.current = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries.filter((entry) => entry.isIntersecting)

        if (visibleEntries.length > 0) {
          const sorted = visibleEntries.sort((a, b) => {
            const aTop = a.boundingClientRect.top
            const bTop = b.boundingClientRect.top
            return aTop - bTop
          })

          const topEntry = sorted[0]
          if (topEntry?.target.id) {
            setActiveSection(topEntry.target.id)
          }
        }
      },
      {
        rootMargin: '-20% 0px -70% 0px',
        threshold: [0, 0.25, 0.5, 0.75, 1],
      },
    )

    sections.forEach((section) => {
      const element = document.getElementById(section.id)
      if (element) {
        observerRef.current?.observe(element)
      }
    })

    return () => {
      observerRef.current?.disconnect()
    }
  }, [sections, isLinkMode, pathname])

  const handleScrollClick = (sectionId: string) => {
    setActiveSection(sectionId)
    const element = document.getElementById(sectionId)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const NavItems = ({ onItemClick }: { onItemClick?: () => void }) => (
    <div className="space-y-1">
      {sections.map((section) => {
        const isActive = activeSection === section.id || (section.href && pathname === section.href)

        if (section.href) {
          return (
            <Link
              key={section.id}
              href={section.href}
              onClick={onItemClick}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'relative flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive ? '' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
              style={
                isActive
                  ? {
                      backgroundColor:
                        'var(--brand-primary-muted, color-mix(in oklch, var(--primary) 15%, transparent))',
                      color: 'var(--brand-primary, var(--primary))',
                    }
                  : undefined
              }
            >
              {isActive && (
                <div
                  className="absolute left-0 top-[6px] bottom-[6px] w-[3px] rounded-full"
                  style={{ backgroundColor: 'var(--brand-primary, var(--primary))' }}
                />
              )}
              {section.icon}
              {section.label}
            </Link>
          )
        }

        return (
          <button
            key={section.id}
            onClick={() => {
              handleScrollClick(section.id)
              onItemClick?.()
            }}
            aria-current={isActive ? 'true' : undefined}
            className={cn(
              'relative flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              isActive ? '' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
            style={
              isActive
                ? {
                    backgroundColor:
                      'var(--brand-primary-muted, color-mix(in oklch, var(--primary) 15%, transparent))',
                    color: 'var(--brand-primary, var(--primary))',
                  }
                : undefined
            }
          >
            {isActive && (
              <div
                className="absolute left-0 top-[6px] bottom-[6px] w-[3px] rounded-full"
                style={{ backgroundColor: 'var(--brand-primary, var(--primary))' }}
              />
            )}
            {section.icon}
            {section.label}
          </button>
        )
      })}
    </div>
  )

  return (
    <>
      {/* Mobile hamburger trigger */}
      <div className="fixed left-4 top-20 z-40 lg:hidden">
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
          <SheetTrigger asChild>
            <button
              className="flex h-10 w-10 items-center justify-center rounded-lg border bg-background shadow-sm hover:bg-muted"
              aria-label="Open navigation menu"
            >
              <IconMenu2 className="h-5 w-5" />
            </button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72">
            <SheetHeader>
              <SheetTitle>{brandName || 'Navigation'}</SheetTitle>
            </SheetHeader>
            <nav className="mt-6" aria-label="Brand sections">
              <NavItems onItemClick={() => setIsOpen(false)} />
            </nav>
          </SheetContent>
        </Sheet>
      </div>

      {/* Desktop sidebar */}
      <nav
        aria-label="Brand sections"
        className={cn('sticky top-20 hidden h-fit w-60 shrink-0 lg:block', className)}
      >
        <NavItems />
      </nav>
    </>
  )
}
