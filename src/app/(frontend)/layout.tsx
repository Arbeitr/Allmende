import React, { Suspense } from 'react'
import { cookies } from 'next/headers'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getLocale } from 'next-intl/server'
import './globals.css'
import { Header } from '@/components/layout/Header'
import { CommandPalette } from '@/components/search/CommandPalette'
import { BrandProvider } from '@/components/brand/BrandProvider'

export const metadata = {
  description: 'Brand management platform for creating on-brand marketing materials',
  title: 'Brand Platform',
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props
  const locale = await getLocale()
  const messages = await getMessages()

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Suspense fallback={null}>
            <BrandProvider>
              <Header />
              <main className="flex-1">{children}</main>
              <CommandPalette />
            </BrandProvider>
          </Suspense>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
