import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { IconArrowRight } from '@tabler/icons-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { startPageIconMap } from './icon-map'
import type { Brand } from '@/payload-types'

/** Path prefixes that require authentication */
const AUTH_PROTECTED_PREFIXES = ['/templates', '/template-builder', '/settings', '/dashboard']

interface StartPageQuickLinksProps {
  brand: Brand
  isAuthenticated: boolean
  brandColor?: string
}

export async function StartPageQuickLinks({
  brand,
  isAuthenticated,
  brandColor,
}: StartPageQuickLinksProps) {
  const t = await getTranslations('startPage')
  const config = brand.startPageQuickLinks
  if (!config?.enabled) return null

  let links = config.links ?? []

  // Filter out auth-protected links for anonymous users
  if (!isAuthenticated) {
    links = links.filter(
      (link) => !AUTH_PROTECTED_PREFIXES.some((prefix) => link.url.startsWith(prefix)),
    )
  }

  if (links.length === 0) {
    return (
      <section className="container py-12">
        <p className="text-center text-sm text-muted-foreground">{t('noQuickLinks')}</p>
      </section>
    )
  }

  return (
    <section className="container py-12">
      <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {links.map((link, i) => {
          const IconComponent = link.icon ? startPageIconMap[link.icon] : null
          return (
            <Card key={i} className="group transition-all hover:shadow-lg">
              <CardHeader>
                {IconComponent && (
                  <div
                    className="mb-2 flex h-12 w-12 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: brandColor ? `${brandColor}1a` : undefined,
                      color: brandColor || undefined,
                    }}
                  >
                    <IconComponent className="h-6 w-6" />
                  </div>
                )}
                <CardTitle>{link.title}</CardTitle>
                {link.description && <CardDescription>{link.description}</CardDescription>}
              </CardHeader>
              <CardContent>
                <Link
                  href={link.url}
                  className="inline-flex items-center text-sm font-medium hover:underline"
                  style={{ color: brandColor || undefined }}
                >
                  {link.title}
                  <IconArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
