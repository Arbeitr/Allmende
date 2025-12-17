import React from 'react'
import './globals.css'
import { Header } from '@/components/layout/Header'
import { CommandPalette } from '@/components/search/CommandPalette'

export const metadata = {
  description: 'Brand management platform for creating on-brand marketing materials',
  title: 'Brand Platform',
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <Header />
        <main className="flex-1">{children}</main>
        <CommandPalette />
      </body>
    </html>
  )
}
