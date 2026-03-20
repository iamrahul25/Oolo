import sharp from 'sharp'
import { readdir } from 'fs/promises'
import path from 'path'

const imagesDir = path.join(process.cwd(), 'public', 'images')
const force = process.argv.includes('--force')

function getMaxWidth(fileName) {
  const lower = fileName.toLowerCase()
  if (lower === 'website-demo-image.png') return 1400
  if (lower === 'chess-game.png') return 900
  return 1600
}

async function convertFile(fileName) {
  const ext = path.extname(fileName).toLowerCase()
  if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) return
  if (ext === '.webp') return

  const inputPath = path.join(imagesDir, fileName)
  const outName = fileName.replace(ext, '.webp')
  const outPath = path.join(imagesDir, outName)

  if (!force) {
    try {
      await sharp(outPath).metadata()
      // If output exists and can be opened, skip.
      // eslint-disable-next-line no-console
      console.log(`skip (exists): ${outName}`)
      return
    } catch {
      // file doesn't exist or is invalid -> convert
    }
  }

  const maxWidth = getMaxWidth(fileName)
  const quality = 82

  await sharp(inputPath)
    .resize({ width: maxWidth, withoutEnlargement: true })
    .webp({ quality, effort: 6 })
    .toFile(outPath)

  // eslint-disable-next-line no-console
  console.log(`converted: ${fileName} -> ${outName}`)
}

async function main() {
  const entries = await readdir(imagesDir)
  const targets = entries.filter((f) => /\.(png|jpe?g)$/i.test(f))
  if (targets.length === 0) {
    // eslint-disable-next-line no-console
    console.log(`No PNG/JPEG files found in ${imagesDir}`)
    return
  }

  // eslint-disable-next-line no-console
  console.log(`Converting ${targets.length} images in ${imagesDir}...`)
  for (const fileName of targets) await convertFile(fileName)
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Image conversion failed:', err)
  process.exit(1)
})

