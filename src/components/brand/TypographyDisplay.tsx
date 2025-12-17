import type { TypographySpec } from '@/payload-types'

interface TypographyDisplayProps {
  specs: TypographySpec[]
}

export function TypographyDisplay({ specs }: TypographyDisplayProps) {
  return (
    <div className="space-y-8">
      {specs.map((spec) => (
        <div key={spec.id} className="rounded-lg border p-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            {/* Preview */}
            <div className="flex-1">
              <p
                className="mb-2"
                style={{
                  fontFamily: spec.fontFamily,
                  fontSize: spec.styles?.fontSize || '1rem',
                  lineHeight: spec.styles?.lineHeight || '1.5',
                  letterSpacing: spec.styles?.letterSpacing || 'normal',
                  textTransform: spec.styles?.textTransform as any || 'none',
                }}
              >
                {spec.name}
              </p>
              <p
                className="text-muted-foreground"
                style={{
                  fontFamily: spec.fontFamily,
                  fontSize: spec.styles?.fontSize || '1rem',
                  lineHeight: spec.styles?.lineHeight || '1.5',
                }}
              >
                The quick brown fox jumps over the lazy dog.
              </p>
            </div>

            {/* Specs */}
            <div className="w-full space-y-2 text-sm md:w-64">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Font Family</span>
                <span className="font-medium">{spec.fontFamily}</span>
              </div>
              {spec.styles?.fontSize && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Size</span>
                  <span className="font-medium">{spec.styles.fontSize}</span>
                </div>
              )}
              {spec.styles?.lineHeight && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Line Height</span>
                  <span className="font-medium">{spec.styles.lineHeight}</span>
                </div>
              )}
              {spec.styles?.letterSpacing && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Letter Spacing</span>
                  <span className="font-medium">{spec.styles.letterSpacing}</span>
                </div>
              )}
              {spec.weights && spec.weights.length > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Weights</span>
                  <span className="font-medium">
                    {spec.weights.map((w) => w.weight).join(', ')}
                  </span>
                </div>
              )}
            </div>
          </div>

          {spec.googleFontUrl && (
            <div className="mt-4 rounded bg-muted p-3">
              <p className="text-xs text-muted-foreground">Google Fonts</p>
              <code className="text-xs">{spec.googleFontUrl}</code>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
