'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  IconSearch,
  IconTemplate,
  IconBook2,
  IconPalette,
  IconMenu2,
  IconWand,
} from '@tabler/icons-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { UserMenu } from '@/components/layout/UserMenu'
import { LanguageToggle } from '@/components/layout/LanguageToggle'
import { OfflineIndicator } from '@/components/layout/OfflineIndicator'
import { BrandSwitcher } from '@/components/brand/BrandSwitcher'
import { BrandLink } from '@/components/brand/BrandLink'
import { cn } from '@/lib/utils'
import { useSession } from '@/lib/auth-client'
import { usePlatformSettings } from '@/components/PlatformSettingsProvider'

export function Header() {
  const pathname = usePathname()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const t = useTranslations('common')
  const { data: session } = useSession()
  const { templateBuilderEnabled, platformName, platformLogoUrl, platformLogoUnoptimized } =
    usePlatformSettings()

  // Check if user is admin or creator
  const canAccessBuilder =
    templateBuilderEnabled &&
    session?.user?.role != null &&
    ['admin', 'creator'].includes(session.user.role)

  const navigation = [
    ...(session && templateBuilderEnabled
      ? [{ name: t('templates'), href: '/templates', icon: IconTemplate }]
      : []),
    { name: t('brandPortal'), href: '/brand', icon: IconBook2 },
    { name: t('assets'), href: '/assets', icon: IconPalette },
  ]

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-14 max-w-screen-2xl items-center">
        {/* Logo */}
        <Link href="/" className="mr-4 flex items-center space-x-2">
          {platformLogoUrl ? (
            <Image
              src={platformLogoUrl}
              alt={platformName ?? 'Brand Platform'}
              width={120}
              height={32}
              className="h-7 w-auto max-w-[120px] object-contain"
              unoptimized={platformLogoUnoptimized}
            />
          ) : (
            <IconPalette className="h-6 w-6 text-primary" />
          )}
          <span className="hidden font-bold sm:inline-block">
            {platformName ?? t('brandPlatform')}
          </span>
        </Link>

        {/* Brand Switcher - Shows when multiple brands exist */}
        <div className="mr-4 hidden md:block">
          <BrandSwitcher />
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex md:flex-1 md:items-center md:gap-6">
          {navigation.map((item) => {
            const Icon = item.icon
            const isActive = pathname.startsWith(item.href)
            return (
              <BrandLink
                key={item.name}
                href={item.href}
                className={cn(
                  'flex items-center gap-2 text-sm font-medium transition-colors hover:text-foreground/80',
                  isActive ? 'text-foreground' : 'text-foreground/60',
                )}
              >
                <Icon className="h-4 w-4" />
                {item.name}
              </BrandLink>
            )
          })}

          {/* Template Builder - Admin/Editor only */}
          {canAccessBuilder && (
            <Link
              href="/template-builder"
              className={cn(
                'flex items-center gap-2 text-sm font-medium transition-colors hover:text-foreground/80',
                pathname.startsWith('/template-builder') ? 'text-foreground' : 'text-foreground/60',
              )}
            >
              <IconWand className="h-4 w-4" />
              {t('templateBuilder')}
            </Link>
          )}
        </nav>

        {/* Search trigger & User */}
        <div className="flex flex-1 items-center justify-end gap-2">
          <OfflineIndicator className="hidden sm:flex" />

          <Button
            variant="outline"
            className="relative h-9 w-9 p-0 xl:h-10 xl:w-60 xl:justify-start xl:px-3 xl:py-2"
            onClick={() => {
              // Trigger command palette - will be implemented
              document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))
            }}
          >
            <IconSearch className="h-4 w-4 xl:mr-2" />
            <span className="hidden xl:inline-flex">{t('search')}</span>
            <kbd className="pointer-events-none absolute right-1.5 top-2 hidden h-6 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-xs font-medium opacity-100 xl:flex">
              <span className="text-xs">⌘</span>K
            </kbd>
          </Button>

          <LanguageToggle />

          <UserMenu />

          {/* Mobile menu button */}
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 md:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            <IconMenu2 className="h-4 w-4" />
            <span className="sr-only">{t('toggleMenu')}</span>
          </Button>
        </div>
      </div>

      {/* Mobile Navigation */}
      {mobileMenuOpen && (
        <div className="border-t md:hidden">
          <nav className="container grid gap-2 py-4">
            {' '}
            {/* Brand Switcher - visible on mobile */}
            <div className="pb-2">
              <BrandSwitcher />
            </div>{' '}
            {navigation.map((item) => {
              const Icon = item.icon
              const isActive = pathname.startsWith(item.href)
              return (
                <BrandLink
                  key={item.name}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent',
                    isActive ? 'bg-accent text-foreground' : 'text-foreground/60',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.name}
                </BrandLink>
              )
            })}
            {/* Template Builder - Admin/Editor only */}
            {canAccessBuilder && (
              <Link
                href="/template-builder"
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent',
                  pathname.startsWith('/template-builder')
                    ? 'bg-accent text-foreground'
                    : 'text-foreground/60',
                )}
              >
                <IconWand className="h-4 w-4" />
                {t('templateBuilder')}
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  )
}
