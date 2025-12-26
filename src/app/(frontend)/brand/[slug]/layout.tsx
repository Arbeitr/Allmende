import { BrandCacheProvider } from '@/components/brand/BrandCacheProvider'

export default async function BrandLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params

  return (
    <BrandCacheProvider slug={slug}>
      {children}
    </BrandCacheProvider>
  )
}
