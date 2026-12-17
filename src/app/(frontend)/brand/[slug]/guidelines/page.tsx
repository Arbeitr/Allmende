import { permanentRedirect } from 'next/navigation'

// The guideline index was folded into the brand hub's shortcut grid
export default async function GuidelinesIndexPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  permanentRedirect(`/brand/${slug}#shortcuts`)
}
