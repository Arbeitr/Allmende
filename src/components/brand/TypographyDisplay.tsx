import { useTranslations } from 'next-intl'
import { Heading } from '@/components/ui/heading'
import { BrandFontFaces } from '@/components/brand/BrandFontFaces'
import type { TypographySpec } from '@/payload-types'

const WEIGHT_NAMES: Record<string, string> = {
  '100': 'Thin',
  '200': 'Extra Light',
  '300': 'Light',
  '400': 'Regular',
  '500': 'Medium',
  '600': 'Semi Bold',
  '700': 'Bold',
  '800': 'Extra Bold',
  '900': 'Black',
}

const SPECIMEN_ROWS = [
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  'abcdefghijklmnopqrstuvwxyz',
  "1234567890'¡?¿^*",
]

function SpecimenGrid({ fontFamily, fontWeight }: { fontFamily: string; fontWeight?: string }) {
  return (
    <div className="space-y-0.5">
      {SPECIMEN_ROWS.map((row, ri) => (
        <div key={ri} className="flex flex-wrap">
          {row.split('').map((char, ci) =>
            char === ' ' ? (
              <span key={ci} className="w-5" />
            ) : (
              <span
                key={ci}
                className="flex h-8 w-8 items-center justify-center text-sm"
                style={{ fontFamily, fontWeight }}
              >
                {char}
              </span>
            ),
          )}
        </div>
      ))}
    </div>
  )
}

interface TypographyDisplayProps {
  specs: TypographySpec[]
  specimenText: string
  headingLevel?: number
}

export function TypographyDisplay({
  specs,
  specimenText,
  headingLevel = 2,
}: TypographyDisplayProps) {
  const t = useTranslations('brand.typography')

  return (
    <div>
      <BrandFontFaces specs={specs} />
      {specs.map((spec) => (
        <section key={spec.id} className="border-t pt-12 pb-16">
          {/* Font loading — precedence hoists the <link> into <head> (React 19), fixing Firefox Android */}
          {/* eslint-disable-next-line @next/next/no-page-custom-font */}
          {spec.googleFontUrl && (
            <link rel="stylesheet" href={spec.googleFontUrl} precedence="default" />
          )}

          {/* Header: font name + category | Google Fonts source */}
          <div className="mb-2 flex items-start justify-between gap-6">
            <div>
              <Heading
                level={headingLevel}
                className="text-5xl font-semibold leading-tight"
                style={{ fontFamily: spec.fontFamily }}
              >
                {spec.fontFamily}
              </Heading>
              <span className="mt-2 inline-block text-xs text-muted-foreground">
                {t(`categories.${spec.category}`)}
              </span>
            </div>
            {spec.googleFontUrl && (
              <div className="shrink-0 text-right text-sm">
                <p className="text-muted-foreground">Google Fonts</p>
              </div>
            )}
          </div>

          {/* Preview sentence */}
          <p
            className="mb-6"
            style={{
              fontFamily: spec.fontFamily,
              fontSize: spec.styles?.fontSize || '1rem',
              lineHeight: spec.styles?.lineHeight || '1.5',
              letterSpacing: spec.styles?.letterSpacing || 'normal',
              textTransform:
                (spec.styles?.textTransform as React.CSSProperties['textTransform']) ?? 'none',
            }}
          >
            {specimenText}
          </p>

          {/* Spec metadata row — label · value pairs separated by spaces */}
          <div className="mb-0 border-b pb-8 text-sm text-muted-foreground">
            <span>
              {t('fontFamily')}{' '}
              <span className="font-semibold text-foreground">{spec.fontFamily}</span>
            </span>
            {spec.styles?.fontSize && (
              <>
                <span className="mx-3 opacity-30">·</span>
                <span>
                  {t('size')}{' '}
                  <span className="font-semibold text-foreground">{spec.styles.fontSize}</span>
                </span>
              </>
            )}
            {spec.styles?.lineHeight && (
              <>
                <span className="mx-3 opacity-30">·</span>
                <span>
                  {t('lineHeight')}{' '}
                  <span className="font-semibold text-foreground">{spec.styles.lineHeight}</span>
                </span>
              </>
            )}
            {spec.styles?.letterSpacing && (
              <>
                <span className="mx-3 opacity-30">·</span>
                <span>
                  {t('letterSpacing')}{' '}
                  <span className="font-semibold text-foreground">{spec.styles.letterSpacing}</span>
                </span>
              </>
            )}
            {spec.weights && spec.weights.length > 0 && (
              <>
                <span className="mx-3 opacity-30">·</span>
                <span>
                  {t('weights')}{' '}
                  <span className="font-semibold text-foreground">
                    {spec.weights.map((w) => w.weight).join(', ')}
                  </span>
                </span>
              </>
            )}
          </div>

          {/* Per-weight specimen rows */}
          {spec.weights && spec.weights.length > 0 ? (
            spec.weights.map((w, i) => (
              <div key={i} className="border-b py-8">
                {/* Weight label row */}
                <p className="mb-4 text-sm text-muted-foreground">
                  {WEIGHT_NAMES[w.weight] ?? w.weight}{' '}
                  <span className="opacity-60">({w.weight})</span>
                </p>
                {/* Specimen + Aa */}
                <div className="flex items-end justify-between gap-8">
                  <SpecimenGrid fontFamily={spec.fontFamily} fontWeight={w.weight} />
                  <p
                    className="shrink-0 text-[9rem] leading-none"
                    style={{ fontFamily: spec.fontFamily, fontWeight: w.weight }}
                  >
                    Aa
                  </p>
                </div>
              </div>
            ))
          ) : (
            <div className="border-b py-8">
              <div className="flex items-end justify-between gap-8">
                <SpecimenGrid fontFamily={spec.fontFamily} />
                <p
                  className="shrink-0 text-[9rem] leading-none"
                  style={{ fontFamily: spec.fontFamily }}
                >
                  Aa
                </p>
              </div>
            </div>
          )}
        </section>
      ))}
    </div>
  )
}
