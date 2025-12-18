import { getPayload } from 'payload'
import { redirect } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import config from '@/payload.config'
import { CreationsGrid } from './CreationsGrid'

export const metadata = {
  title: 'My Creations - Brand Platform',
  description: 'View and manage your saved creations',
}

export default async function MyCreationsPage() {
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })

  // Check if user is authenticated
  const { user } = await payload.auth({ headers })
  if (!user) {
    redirect('/login?redirect=/my-creations')
  }

  // Fetch user's creations
  const creations = await payload.find({
    collection: 'user-creations',
    where: {
      createdBy: { equals: user.id },
    },
    depth: 2,
    limit: 50,
    sort: '-updatedAt',
  })

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">My Creations</h1>
        <p className="mt-2 text-muted-foreground">
          Your saved designs and customizations.
        </p>
      </div>

      {creations.docs.length > 0 ? (
        <CreationsGrid creations={creations.docs} />
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <p className="text-lg font-medium">No creations yet</p>
          <p className="mt-1 text-muted-foreground">
            Start by customizing a template from the{' '}
            <a href="/templates" className="text-primary underline">
              Template Library
            </a>
            .
          </p>
        </div>
      )}
    </div>
  )
}
