import sharp from 'sharp'
import { readdir, stat } from 'fs/promises'
import path from 'path'

const imagesDir = path.join(process.cwd(), 'public', 'images')

const inPlace = process.argv.includes('--in-place')
const force = process.argv.includes('--force')

// Optional args:
// --file=animated.gif
// --quality=60
const fileArg = process.argv.find((a) => a.startsWith('--file='))
const fileNameOnly = fileArg ? fileArg.split('=')[1] : null

const qualityArg = process.argv.find((a) => a.startsWith('--quality='))
const quality = qualityArg ? Number(qualityArg.split('=')[1]) : 60

if (!Number.isFinite(quality) || quality < 1 || quality > 100) {
  // eslint-disable-next-line no-console
  console.warn(`Invalid --quality value "${qualityArg}", defaulting to 60`)
}

const effectiveQuality = Number.isFinite(quality) ? quality : 60

function getMaxWidth(fileName) {
  const lower = fileName.toLowerCase()
  // Landing hero is displayed as ~280-360px wide, so we can safely downscale.
  if (lower === 'animated.gif') return 360
  return null
}

async function compressGif(fileName) {
  const inputPath = path.join(imagesDir, fileName)
  const ext = path.extname(fileName).toLowerCase()
  if (ext !== '.gif') return

  const base = fileName.slice(0, -ext.length)
  const outName = inPlace ? fileName : `${base}.min.gif`
  const outPath = path.join(imagesDir, outName)

  if (!inPlace && !force) {
    try {
      await stat(outPath)
      console.log(`skip (exists): ${outName}`)
      return
    } catch {
      // continue
    }
  }

  const inputMeta = await sharp(inputPath, { animated: true }).metadata()
  const inputPages = inputMeta.pages ?? 1

  const maxWidth = getMaxWidth(fileName)

  // Re-encode as GIF while keeping animation.
  // Also downscale when appropriate to reduce bytes.
  let pipeline = sharp(inputPath, { animated: true })
  if (maxWidth) pipeline = pipeline.resize({ width: maxWidth, withoutEnlargement: true })

  await pipeline
    .gif({
      effort: 6,
      reoptimise: true,
      quality: effectiveQuality,
    })
    .toFile(outPath)

  const outputMeta = await sharp(outPath, { animated: true }).metadata()
  const outputPages = outputMeta.pages ?? 1

  const inSize = (await stat(inputPath)).size
  const outSize = (await stat(outPath)).size

  // eslint-disable-next-line no-console
  console.log(
    `compressed: ${fileName} -> ${outName} | pages: ${inputPages} -> ${outputPages} | ${inSize} -> ${outSize} bytes`
  )
}

async function main() {
  const entries = await readdir(imagesDir)
  const gifs = entries.filter((f) => f.toLowerCase().endsWith('.gif'))

  const targets = fileNameOnly ? gifs.filter((f) => f === fileNameOnly) : gifs
  if (targets.length === 0) {
    // eslint-disable-next-line no-console
    console.log(`No GIFs found to compress in ${imagesDir}`)
    return
  }

  // eslint-disable-next-line no-console
  console.log(`Compressing ${targets.length} GIF(s) in ${imagesDir}...`)
  for (const fileName of targets) {
    await compressGif(fileName)
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('GIF compression failed:', err)
  process.exit(1)
})

