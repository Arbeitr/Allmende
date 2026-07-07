import { BackToTop } from '@/components/ui/back-to-top'

export default function BrandLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <BackToTop />
    </>
  )
}
