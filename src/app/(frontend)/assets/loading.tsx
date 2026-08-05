export default function AssetsLoading() {
  return (
    <div className="container py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="h-9 w-52 animate-pulse rounded-lg bg-muted" />
        <div className="mt-2 h-5 w-80 animate-pulse rounded bg-muted" />
        <div className="mt-4 h-9 w-36 animate-pulse rounded-full bg-muted" />
      </div>

      {/* Section 1 */}
      <section className="mb-12">
        <div className="mb-4 h-7 w-24 animate-pulse rounded bg-muted" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      </section>

      {/* Section 2 */}
      <section className="mb-12">
        <div className="mb-4 h-7 w-36 animate-pulse rounded bg-muted" />
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      </section>

      {/* Section 3 */}
      <section className="mb-12">
        <div className="mb-4 h-7 w-28 animate-pulse rounded bg-muted" />
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      </section>
    </div>
  )
}
