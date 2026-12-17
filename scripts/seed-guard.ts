/** Exit unless the script may run here: seed scripts must not touch a production database by accident. */
export function assertSeedAllowed(scriptName: string): void {
  const forced =
    process.argv.includes('--allow-production') || process.env.SEED_ALLOW_PRODUCTION === '1'
  if (process.env.NODE_ENV === 'production' && !forced) {
    console.error(
      `❌ ${scriptName} refuses to run with NODE_ENV=production.\n` +
        '   Pass --allow-production or set SEED_ALLOW_PRODUCTION=1 if this is intended.',
    )
    process.exit(1)
  }
}
