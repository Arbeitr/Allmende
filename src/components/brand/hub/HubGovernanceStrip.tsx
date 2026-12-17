import type { Brand } from '@/payload-types'

interface HubGovernanceStripProps {
  brand: Brand
  locale: string
  labels: { contact: string; lastReviewed: string }
}

export function HubGovernanceStrip({ brand, locale, labels }: HubGovernanceStripProps) {
  const contact = brand.brandContact

  return (
    <footer
      id="governance"
      className="mt-20 flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-6 text-sm text-muted-foreground"
    >
      {(contact?.name || contact?.email || contact?.department) && (
        <span className="flex flex-wrap items-center gap-x-2">
          <span className="font-medium text-foreground">{labels.contact}:</span>
          {contact?.name && <span>{contact.name}</span>}
          {contact?.department && <span>· {contact.department}</span>}
          {contact?.email && (
            <a href={`mailto:${contact.email}`} className="hover:text-foreground hover:underline">
              · {contact.email}
            </a>
          )}
        </span>
      )}
      {brand.lastReviewed && (
        <span>
          {labels.lastReviewed}:{' '}
          <time dateTime={brand.lastReviewed}>
            {new Date(brand.lastReviewed).toLocaleDateString(locale, {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </time>
        </span>
      )}
    </footer>
  )
}
