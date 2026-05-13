import React, { Suspense } from 'react'
import { cookies } from 'next/headers'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getLocale } from 'next-intl/server'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Header } from '@/components/layout/Header'
import { CommandPalette } from '@/components/search/CommandPalette'
import { BrandProvider } from '@/components/brand/BrandProvider'
import { PlatformSettingsProvider } from '@/components/PlatformSettingsProvider'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import { PWASync } from '@/components/layout/PWASync'
import { CookieConsent } from '@/components/layout/CookieConsent'
import { Toaster } from 'sonner'

export const metadata: Metadata = {
  title: 'Brand Platform',
  description: 'Brand management platform for creating on-brand marketing materials',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Brand Platform',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/icons/manifest-icon-192.maskable.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/manifest-icon-512.maskable.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-icon-180.png', sizes: '180x180', type: 'image/png' }],
  },
}

export const viewport: Viewport = {
  themeColor: '#0f172a',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props
  const locale = await getLocale()
  const messages = await getMessages()
  const rawSettings = await getPlatformSettings()
  const platformSettings = resolveSettings(rawSettings)

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Suspense fallback={null}>
            <PlatformSettingsProvider initialSettings={platformSettings}>
              <BrandProvider>
                <Header />
                <main className="flex-1">{children}</main>
                <CommandPalette />
                <PWASync />
                <CookieConsent />
                <Toaster position="bottom-right" />
              </BrandProvider>
            </PlatformSettingsProvider>
          </Suspense>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
