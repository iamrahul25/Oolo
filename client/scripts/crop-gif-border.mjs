import sharp from 'sharp'
import path from 'path'
import { readdir, stat, rename, unlink } from 'fs/promises'

// Crops `--crop=<px>` pixels from each edge of an animated GIF.
// Example:
//   node scripts/crop-gif-border.mjs --file=animated.gif --crop=5 --in-place

const imagesDir = path.join(process.cwd(), 'public', 'images')

const inPlace = process.argv.includes('--in-place')
const force = process.argv.includes('--force')

// Optional args:
// --file=animated.gif
// --crop=5
// --quality=100 (GIF output quality)
// --effort=6
const fileArg = process.argv.find((a) => a.startsWith('--file='))
const fileNameOnly = fileArg ? fileArg.split('=')[1] : null

const cropArg = process.argv.find((a) => a.startsWith('--crop='))
const cropPx = cropArg ? Number(cropArg.split('=')[1]) : 5

const qualityArg = process.argv.find((a) => a.startsWith('--quality='))
const quality = qualityArg ? Number(qualityArg.split('=')[1]) : 100

const effortArg = process.argv.find((a) => a.startsWith('--effort='))
const effort = effortArg ? Number(effortArg.split('=')[1]) : 6

if (!Number.isFinite(cropPx) || cropPx < 0) {
  // eslint-disable-next-line no-console
  console.error(`Invalid --crop value: "${cropArg}"`)
  process.exit(1)
}

if (!Number.isFinite(quality) || quality < 1 || quality > 100) {
  // eslint-disable-next-line no-console
  console.warn(`Invalid --quality value "${qualityArg}", defaulting to 100`)
}

if (!Number.isFinite(effort) || effort < 1) {
  // eslint-disable-next-line no-console
  console.warn(`Invalid --effort value "${effortArg}", defaulting to 6`)
}

async function cropGif(fileName) {
  const inputPath = path.join(imagesDir, fileName)
  const ext = path.extname(fileName).toLowerCase()
  if (ext !== '.gif') return

  const base = fileName.slice(0, -ext.length)
  const tmpOutName = `${base}.cropped.tmp.gif`
  const outName = inPlace ? fileName : `${base}.cropped.gif`
  const outPath = inPlace ? path.join(imagesDir, tmpOutName) : path.join(imagesDir, outName)

  // Skip if output exists (unless --force)
  if (!inPlace && !force) {
    try {
      await stat(outPath)
      // eslint-disable-next-line no-console
      console.log(`skip (exists): ${outName}`)
      return
    } catch {
      // continue
    }
  }

  const inputMeta = await sharp(inputPath, { animated: true }).metadata()
  // For animated GIFs, sharp reports:
  // - `width` as frame width
  // - `height` as total height across frames (pages * pageHeight)
  // - `pageHeight` as per-frame height
  const width = inputMeta.width
  const height = inputMeta.pageHeight ?? inputMeta.height

  if (!width || !height) {
    // eslint-disable-next-line no-console
    throw new Error(`Could not read dimensions for ${fileName}`)
  }

  const left = Math.floor(cropPx)
  const top = Math.floor(cropPx)
  const outWidth = width - left * 2
  const outHeight = height - top * 2

  if (outWidth <= 0 || outHeight <= 0) {
    throw new Error(
      `Crop too large for ${fileName}: ${width}x${height}, crop=${left}px per side`,
    )
  }

  const inSize = (await stat(inputPath)).size

  await sharp(inputPath, { animated: true })
    .extract({ left, top, width: outWidth, height: outHeight })
    .gif({
      effort,
      reoptimise: true,
      quality: Math.max(1, Math.min(100, quality)),
    })
    .toFile(outPath)

  const outSize = (await stat(outPath)).size

  if (inPlace) {
    // Swap input with the newly cropped GIF.
    // Sharp cannot write to the same path it reads from.
    const backupPath = path.join(imagesDir, `${base}.cropped.bak.gif`)
    try {
      await unlink(backupPath).catch(() => {})
      await rename(inputPath, backupPath)
      await rename(outPath, inputPath)
      await unlink(backupPath)
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn('In-place swap failed; leaving temp file:', err)
      // Best-effort cleanup of tmp file is intentionally omitted on failure.
      // eslint-disable-next-line no-console
      console.warn(`Temp file remains at: ${outPath}`)
      process.exit(1)
    }
    // eslint-disable-next-line no-console
    console.log(
      `cropped: ${fileName} -> ${fileName} | ${width}x${height} -> ${outWidth}x${outHeight} | ${inSize} -> ${outSize} bytes`,
    )
    return
  }

  // eslint-disable-next-line no-console
  console.log(
    `cropped: ${fileName} -> ${outName} | ${width}x${height} -> ${outWidth}x${outHeight} | ${inSize} -> ${outSize} bytes`,
  )
}

async function main() {
  const entries = await readdir(imagesDir)
  const gifs = entries.filter((f) => f.toLowerCase().endsWith('.gif'))

  const targets = fileNameOnly ? gifs.filter((f) => f === fileNameOnly) : gifs
  if (targets.length === 0) {
    // eslint-disable-next-line no-console
    console.log(`No GIFs found to crop in ${imagesDir}`)
    return
  }

  // eslint-disable-next-line no-console
  console.log(
    `Cropping ${targets.length} GIF(s) in ${imagesDir} by ${cropPx}px from each edge...`,
  )

  for (const fileName of targets) {
    await cropGif(fileName)
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('GIF crop failed:', err)
  process.exit(1)
})

