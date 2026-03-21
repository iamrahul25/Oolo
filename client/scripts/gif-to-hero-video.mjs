/**
 * Builds hero-loop.mp4 + hero-loop.webm from public/images/animated.gif
 * for the landing hero (better LCP than a large GIF).
 *
 * Run: npm run hero-video
 * Uses ffmpeg-static, or FFMPEG_PATH to a system ffmpeg binary.
 */
import { spawnSync } from 'child_process'
import ffmpegStatic from 'ffmpeg-static'
import { existsSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const clientRoot = path.join(__dirname, '..')
const imagesDir = path.join(clientRoot, 'public', 'images')

const inputGif = path.join(imagesDir, 'animated.gif')
const outMp4 = path.join(imagesDir, 'hero-loop.mp4')
const outWebm = path.join(imagesDir, 'hero-loop.webm')

const ffmpegPath = process.env.FFMPEG_PATH || ffmpegStatic
if (!ffmpegPath || !existsSync(ffmpegPath)) {
  console.error(
    'ffmpeg not found. Run npm install (for ffmpeg-static) or set FFMPEG_PATH to your ffmpeg executable.'
  )
  process.exit(1)
}

if (!existsSync(inputGif)) {
  console.error('Missing input:', inputGif)
  process.exit(1)
}

function run(args) {
  const r = spawnSync(ffmpegPath, args, { stdio: 'inherit' })
  if (r.status !== 0) process.exit(r.status ?? 1)
}

const vfMp4 = 'fps=24,scale=720:-2:flags=lanczos,format=yuv420p'

console.log('Encoding', outMp4)
run([
  '-y',
  '-i',
  inputGif,
  '-an',
  '-movflags',
  '+faststart',
  '-c:v',
  'libx264',
  '-preset',
  'medium',
  '-crf',
  '28',
  '-vf',
  vfMp4,
  outMp4,
])

// VP8 encodes faster than VP9; still much smaller than GIF for most loops.
console.log('Encoding', outWebm)
run([
  '-y',
  '-i',
  inputGif,
  '-an',
  '-c:v',
  'libvpx',
  '-b:v',
  '900k',
  '-auto-alt-ref',
  '0',
  '-vf',
  'fps=24,scale=720:-2:flags=lanczos',
  outWebm,
])

console.log('Done:', outMp4, outWebm)
