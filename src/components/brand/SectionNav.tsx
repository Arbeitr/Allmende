'use client'

import { useEffect, useState } from 'react'

export interface SectionNavItem {
  id: string
  label: string
}

interface SectionNavProps {
  sections: SectionNavItem[]
}

export function SectionNav({ sections }: SectionNavProps) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? '')

  // Scroll-spy: the active section is deterministically the last one whose
  // heading has crossed 25% from the top of the viewport. This matches the
  // pattern used by Stripe, Tailwind, Vercel and GitHub docs — always exactly
  // one active item, no race conditions from simultaneous intersections.
  useEffect(() => {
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

    // Set correct active on mount (handles back-navigation / direct anchor links)
    setActiveId(getActive())

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(rafId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const scrollTo = (id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY - 80
    window.scrollTo({ top, behavior: 'smooth' })
  }

  if (sections.length < 2) return null

  return (
    <nav
      aria-label="On-page sections"
      className="fixed right-4 top-1/2 -translate-y-1/2 z-50 group"
    >
      <ul className="flex flex-col items-end gap-1 py-1">
        {sections.map(({ id, label }) => {
          const isActive = id === activeId
          return (
            <li key={id}>
              <button
                onClick={() => scrollTo(id)}
                className="flex cursor-pointer items-center gap-2 group/item"
                aria-label={label}
              >
                {/* Label — always visible for active, slides in from right on hover for others */}
                <span
                  className={`
                    whitespace-nowrap text-xs leading-normal transition-all duration-200 overflow-hidden
                    ${
                      isActive
                        ? 'max-w-[180px] opacity-100 font-semibold text-foreground'
                        : 'max-w-0 opacity-0 group-hover:max-w-[180px] group-hover:opacity-60 group-hover/item:!opacity-100 group-hover/item:!max-w-[180px] text-muted-foreground group-hover/item:!text-foreground'
                    }
                  `}
                >
                  {label}
                </span>

                {/* Dot */}
                <span
                  className={`
                    shrink-0 rounded-full transition-all duration-200
                    ${
                      isActive
                        ? 'h-2 w-2 bg-primary'
                        : 'h-1.5 w-1.5 bg-muted-foreground/30 group-hover:bg-muted-foreground/50 group-hover/item:bg-muted-foreground/70'
                    }
                  `}
                />
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
