import { getPayload } from 'payload'
import Link from 'next/link'
import config from '@/payload.config'
import { IconDownload, IconPalette, IconTypography, IconPhoto } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export const metadata = {
  title: 'Brand Assets - Brand Platform',
  description: 'Download brand assets including logos, colors, and fonts',
}

export default async function AssetsPage() {
  const payload = await getPayload({ config: await config })

  // Fetch all assets
  const [logos, colorPalettes, typography] = await Promise.all([
    payload.find({ collection: 'logo-sets', limit: 100, depth: 2 }),
    payload.find({ collection: 'color-palettes', limit: 100 }),
    payload.find({ collection: 'typography-specs', limit: 100, depth: 1 }),
  ])

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Brand Assets</h1>
        <p className="mt-2 text-muted-foreground">
          Download official brand assets for your projects.
        </p>
      </div>

      {/* Logos Section */}
      <section className="mb-12">
        <div className="mb-4 flex items-center gap-2">
          <IconPhoto className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">Logos</h2>
        </div>
        
        {logos.docs.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No logos available yet. Add them in the admin panel.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {logos.docs.map((logo) => {
              const svgFile = logo.files?.svg as any
              const pngFile = logo.files?.png as any
              
              return (
                <Card key={logo.id}>
                  <CardHeader>
                    <CardTitle className="text-base">{logo.name}</CardTitle>
                    <CardDescription>
                      {logo.variant} • {logo.format}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {svgFile?.url && (
                        <Button size="sm" variant="outline" asChild>
                          <a href={svgFile.url} download>
                            <IconDownload className="mr-1 h-3 w-3" />
                            SVG
                          </a>
                        </Button>
                      )}
                      {pngFile?.url && (
                        <Button size="sm" variant="outline" asChild>
                          <a href={pngFile.url} download>
                            <IconDownload className="mr-1 h-3 w-3" />
                            PNG
                          </a>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      {/* Colors Section */}
      <section className="mb-12">
        <div className="mb-4 flex items-center gap-2">
          <IconPalette className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">Color Palettes</h2>
        </div>
        
        {colorPalettes.docs.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No color palettes available yet. Add them in the admin panel.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {colorPalettes.docs.map((palette) => (
              <Card key={palette.id}>
                <CardHeader>
                  <CardTitle className="text-base">{palette.name}</CardTitle>
                  {palette.description && (
                    <CardDescription>{palette.description}</CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-3">
                    {palette.colors?.map((color, i) => (
                      <div key={i} className="text-center">
                        <div
                          className="h-16 w-16 rounded-lg border shadow-sm"
                          style={{ backgroundColor: color.hex }}
                        />
                        <p className="mt-1 text-xs font-medium">{color.name}</p>
                        <p className="text-xs text-muted-foreground">{color.hex}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Typography Section */}
      <section className="mb-12">
        <div className="mb-4 flex items-center gap-2">
          <IconTypography className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">Typography</h2>
        </div>
        
        {typography.docs.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No typography specs available yet. Add them in the admin panel.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {typography.docs.map((spec) => (
              <Card key={spec.id}>
                <CardHeader>
                  <CardTitle className="text-base">{spec.name}</CardTitle>
                  <CardDescription>{spec.fontFamily}</CardDescription>
                </CardHeader>
                <CardContent>
                  <p
                    className="text-2xl"
                    style={{ fontFamily: spec.fontFamily }}
                  >
                    The quick brown fox
                  </p>
                  {spec.googleFontUrl && (
                    <div className="mt-4">
                      <p className="mb-1 text-xs text-muted-foreground">Google Fonts URL:</p>
                      <code className="block rounded bg-muted p-2 text-xs break-all">
                        {spec.googleFontUrl}
                      </code>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Quick Links */}
      <section className="rounded-lg border bg-muted/50 p-6">
        <h3 className="mb-4 font-semibold">Need more details?</h3>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" asChild>
            <Link href="/brand/logos">Logo Usage Guidelines</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/brand/colors">Color Guidelines</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/brand/typography">Typography Guidelines</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
