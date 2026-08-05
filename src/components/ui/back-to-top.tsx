'use client'

import { useEffect, useRef, useState } from 'react'
import { IconArrowUp } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function BackToTop() {
  const t = useTranslations('common')
  const [visible, setVisible] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const labelRef = useRef<HTMLSpanElement>(null)
  const expandTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isHoveredRef = useRef(false)

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 300)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const expand = () => {
    isHoveredRef.current = true
    setExpanded(true)
    const el = labelRef.current
    if (el) {
      el.style.transition = 'none'
      el.style.opacity = '0'
    }
    if (expandTimerRef.current) clearTimeout(expandTimerRef.current)
    expandTimerRef.current = setTimeout(() => {
      requestAnimationFrame(() => {
        if (!labelRef.current || !isHoveredRef.current) return
        labelRef.current.style.transition = 'opacity 150ms ease-out'
        labelRef.current.style.opacity = '1'
      })
    }, 150)
  }

  const collapse = () => {
    isHoveredRef.current = false
    setExpanded(false)
    if (expandTimerRef.current) {
      clearTimeout(expandTimerRef.current)
      expandTimerRef.current = null
    }
    requestAnimationFrame(() => {
      const el = labelRef.current
      if (!el) return
      el.style.transition = 'opacity 75ms ease-out'
      el.style.opacity = '0'
    })
  }

  return (
    <Button
      variant="secondary"
      aria-label={t('backToTop')}
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      onMouseEnter={expand}
      onMouseLeave={collapse}
      onFocus={expand}
      onBlur={collapse}
      className={cn(
        'relative fixed bottom-6 left-1/2 z-50 -translate-x-1/2 cursor-pointer shadow-md',
        'h-9 justify-start gap-0 pl-[10px]',
        'transition-[width] duration-300 ease-in-out',
        'motion-reduce:translate-y-0 motion-reduce:transition-[opacity] motion-reduce:duration-150',
        expanded ? 'w-36' : 'w-9',
        visible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0 pointer-events-none',
      )}
    >
      <IconArrowUp className="shrink-0" />
      <span
        ref={labelRef}
        className="pointer-events-none absolute left-9 whitespace-nowrap pl-2 opacity-0"
      >
        {t('backToTop')}
      </span>
    </Button>
  )
}
