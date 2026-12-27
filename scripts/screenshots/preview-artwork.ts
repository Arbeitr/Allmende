// Renders the demo artwork to a contact sheet, to review drawing changes without running the pipeline:
//   pnpm exec tsx scripts/screenshots/preview-artwork.ts /tmp/sheet.png
import sharp from 'sharp'
import { ICONS, ILLUSTRATIONS, LOGOS } from './artwork'

const out = process.argv[2]
if (!out) throw new Error('Usage: preview-artwork.ts <output.png>')

const tiles = [
  ...LOGOS.map((l) => l.svg),
  ...Object.values(ILLUSTRATIONS),
  ...ICONS.map((i) => i.svg),
]
const composites = await Promise.all(
  tiles.map(async (source, i) => ({
    input: await sharp(Buffer.from(source))
      .resize(480, 320, { fit: 'contain', background: '#dddddd' })
      .png()
      .toBuffer(),
    left: (i % 4) * 500 + 10,
    top: Math.floor(i / 4) * 340 + 10,
  })),
)

await sharp({
  create: {
    width: 2000,
    height: Math.ceil(tiles.length / 4) * 340,
    channels: 4,
    background: '#fff',
  },
})
  .composite(composites)
  .png()
  .toFile(out)
