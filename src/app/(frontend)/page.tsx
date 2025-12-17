import Link from 'next/link'
import { IconTemplate, IconBook2, IconPalette, IconArrowRight } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function HomePage() {
  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="container flex flex-col items-center justify-center gap-6 pb-8 pt-16 text-center md:pt-24">
        <h1 className="text-3xl font-bold leading-tight tracking-tighter md:text-5xl lg:text-6xl">
          Create On-Brand Content
          <br />
          <span className="text-primary">Every Time</span>
        </h1>
        <p className="max-w-[600px] text-lg text-muted-foreground md:text-xl">
          Your central hub for brand-compliant marketing materials. 
          Access templates, guidelines, and assets all in one place.
        </p>
        <div className="flex flex-col gap-4 sm:flex-row">
          <Button asChild size="lg">
            <Link href="/templates">
              <IconTemplate className="mr-2 h-5 w-5" />
              Browse Templates
            </Link>
          </Button>
          <Button variant="outline" size="lg" asChild>
            <Link href="/brand">
              <IconBook2 className="mr-2 h-5 w-5" />
              View Brand Guidelines
            </Link>
          </Button>
        </div>
      </section>

      {/* Quick Access Cards */}
      <section className="container py-12">
        <div className="grid gap-6 md:grid-cols-3">
          <Card className="group transition-all hover:shadow-lg">
            <CardHeader>
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <IconTemplate className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>Template Library</CardTitle>
              <CardDescription>
                Ready-to-use marketing templates for social media, print, presentations, and more.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link 
                href="/templates" 
                className="inline-flex items-center text-sm font-medium text-primary hover:underline"
              >
                Browse templates
                <IconArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </CardContent>
          </Card>

          <Card className="group transition-all hover:shadow-lg">
            <CardHeader>
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <IconBook2 className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>Brand Guidelines</CardTitle>
              <CardDescription>
                Everything you need to know about using our brand correctly and consistently.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link 
                href="/brand" 
                className="inline-flex items-center text-sm font-medium text-primary hover:underline"
              >
                View guidelines
                <IconArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </CardContent>
          </Card>

          <Card className="group transition-all hover:shadow-lg">
            <CardHeader>
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <IconPalette className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>Brand Assets</CardTitle>
              <CardDescription>
                Download logos, colors, fonts, and other brand assets for your projects.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link 
                href="/assets" 
                className="inline-flex items-center text-sm font-medium text-primary hover:underline"
              >
                Get assets
                <IconArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* CTA Section */}
      <section className="border-t bg-muted/50">
        <div className="container flex flex-col items-center gap-4 py-12 text-center">
          <h2 className="text-2xl font-bold">Ready to create?</h2>
          <p className="text-muted-foreground">
            Press <kbd className="rounded border bg-background px-2 py-1 text-xs font-mono">⌘K</kbd> anytime to quickly search templates and guidelines.
          </p>
        </div>
      </section>
    </div>
  )
}
