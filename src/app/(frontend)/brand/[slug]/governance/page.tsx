import { redirect } from 'next/navigation'

export function generateMetadata() {
  return {}
}

export default async function GovernancePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  redirect(`/brand/${slug}`)
}
