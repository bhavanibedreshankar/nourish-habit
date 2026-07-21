// Generates PWA PNG icons from public/favicon.svg using sharp (dev-only).
import sharp from 'sharp'
import { readFileSync } from 'node:fs'

const svg = readFileSync(new URL('../public/favicon.svg', import.meta.url))

const jobs = [
  { file: 'public/pwa-192.png', size: 192, pad: 0 },
  { file: 'public/pwa-512.png', size: 512, pad: 0 },
  // maskable: safe zone is the inner 80%, so render logo at 80% on brand bg
  { file: 'public/pwa-maskable-512.png', size: 512, pad: 64 },
  { file: 'public/apple-touch-icon.png', size: 180, pad: 0 },
]

for (const { file, size, pad } of jobs) {
  const inner = size - pad * 2
  const logo = await sharp(svg).resize(inner, inner).png().toBuffer()
  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: pad > 0 ? '#2f5a34' : { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: logo, top: pad, left: pad }])
    .png()
    .toFile(file)
  console.log('wrote', file)
}
