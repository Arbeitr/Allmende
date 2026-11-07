/** Canonical URL of a guideline; unbranded guidelines keep the legacy route. */
export function guidelineHref(slug: string, brandSlug?: string | null): string {
  return brandSlug ? `/brand/${brandSlug}/guidelines/${slug}` : `/brand/guidelines/${slug}`
}
