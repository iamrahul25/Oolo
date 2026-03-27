/** Sum RX/TX across all interfaces from Linux /proc-style map */
export function sumLinuxRxTx(
  linux: Record<string, { rxBytes: number; txBytes: number }> | null | undefined
): { rx: number; tx: number } | null {
  if (!linux || typeof linux !== 'object') return null
  let rx = 0
  let tx = 0
  for (const v of Object.values(linux)) {
    rx += v.rxBytes
    tx += v.txBytes
  }
  return { rx, tx }
}

export type ChartHistoryPoint = {
  t: number
  collectedAt: string
  cpu: number
  heapUsed: number
  rss: number
  rxBps: number | null
  txBps: number | null
  linuxTotals: { rx: number; tx: number } | null
}

export function formatBytesPerSec(bps: number): string {
  if (!Number.isFinite(bps) || bps < 0) return '—'
  if (bps < 1024) return `${bps.toFixed(0)} B/s`
  if (bps < 1024 * 1024) return `${(bps / 1024).toFixed(1)} KB/s`
  return `${(bps / 1024 / 1024).toFixed(2)} MB/s`
}

export function bytesToMiB(n: number): number {
  return n / (1024 * 1024)
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n))
}

/** Map domain [d0,d1] to range [r0,r1] */
export function scaleLinear(domain: [number, number], range: [number, number]): (v: number) => number {
  const [d0, d1] = domain
  const [r0, r1] = range
  const denom = d1 - d0 || 1
  return (v: number) => r0 + ((v - d0) / denom) * (r1 - r0)
}

export type SvgLineSeries = {
  label: string
  color: string
  values: number[]
}

export function buildSvgPolylinePoints(
  series: number[],
  width: number,
  height: number,
  pad: { top: number; right: number; bottom: number; left: number },
  yDomain: [number, number]
): string {
  const n = series.length
  if (n === 0) return ''
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const xScale = scaleLinear([0, Math.max(1, n - 1)], [0, innerW])
  const yScale = scaleLinear(yDomain, [innerH, 0])
  const parts: string[] = []
  for (let i = 0; i < n; i++) {
    const x = pad.left + xScale(i)
    const y = pad.top + yScale(clamp(series[i], yDomain[0], yDomain[1]))
    parts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`)
  }
  return parts.join(' ')
}

/** Two series, same length, shared y-domain */
export function buildDualLinePaths(
  a: number[],
  b: number[],
  width: number,
  height: number,
  pad: { top: number; right: number; bottom: number; left: number },
  yDomain: [number, number]
): { pathA: string; pathB: string } {
  const n = Math.min(a.length, b.length)
  if (n === 0) return { pathA: '', pathB: '' }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const xScale = scaleLinear([0, Math.max(1, n - 1)], [0, innerW])
  const yScale = scaleLinear(yDomain, [innerH, 0])
  const seg = (arr: number[]) => {
    const pts: string[] = []
    for (let i = 0; i < n; i++) {
      const x = pad.left + xScale(i)
      const y = pad.top + yScale(clamp(arr[i], yDomain[0], yDomain[1]))
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`)
    }
    return pts.join(' ')
  }
  return { pathA: seg(a), pathB: seg(b) }
}

export function niceYDomain(values: number[], minFloor = 0): [number, number] {
  let lo = minFloor
  let hi = 1
  for (const v of values) {
    if (!Number.isFinite(v)) continue
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  if (hi <= lo) hi = lo + 1
  const pad = (hi - lo) * 0.08 || 0.5
  return [Math.min(minFloor, lo - pad), hi + pad]
}
