import { IconCheck, IconX } from '@tabler/icons-react'
import { Heading } from '@/components/ui/heading'
import type { Brand } from '@/payload-types'

type PersonalityTrait = NonNullable<Brand['personality']>[number]

interface PersonalityTraitsProps {
  traits: PersonalityTrait[]
  headingLevel?: number
}

export function PersonalityTraits({ traits, headingLevel = 3 }: PersonalityTraitsProps) {
  if (!traits || traits.length === 0) {
    return null
  }

  // Separate into "is" and "is not" traits
  const isTraits = traits.filter((t) => !t.isNot)
  const isNotTraits = traits.filter((t) => t.isNot)

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* What the brand IS */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900">
            <IconCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <Heading
            level={headingLevel}
            className="font-semibold text-emerald-700 dark:text-emerald-400"
          >
            What we are
          </Heading>
        </div>
        <div className="space-y-2">
          {isTraits.map((trait, index) => (
            <div
              key={index}
              className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-800 dark:bg-emerald-950/50"
            >
              <p className="font-medium text-emerald-900 dark:text-emerald-100">{trait.trait}</p>
              {trait.description && (
                <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-300">
                  {trait.description}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* What the brand is NOT */}
      {isNotTraits.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-900">
              <IconX className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            </div>
            <Heading
              level={headingLevel}
              className="font-semibold text-rose-700 dark:text-rose-400"
            >
              What we are not
            </Heading>
          </div>
          <div className="space-y-2">
            {isNotTraits.map((trait, index) => (
              <div
                key={index}
                className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 dark:border-rose-800 dark:bg-rose-950/50"
              >
                <p className="font-medium text-rose-900 dark:text-rose-100">{trait.trait}</p>
                {trait.description && (
                  <p className="mt-1 text-sm text-rose-700 dark:text-rose-300">
                    {trait.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
