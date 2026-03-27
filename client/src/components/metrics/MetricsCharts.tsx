import React from 'react'
import { Activity, Cpu, Network } from 'lucide-react'
import type { ChartHistoryPoint } from './metricsChartUtils'
import {
  buildDualLinePaths,
  buildSvgPolylinePoints,
  bytesToMiB,
  formatBytesPerSec,
  niceYDomain,
} from './metricsChartUtils'

const W = 400
const H = 132
const PAD = { top: 10, right: 12, bottom: 22, left: 44 }

function ChartFrame({
  title,
  icon: Icon,
  subtitle,
  isLight,
  children,
}: {
  title: string
  icon: typeof Activity
  subtitle?: string
  isLight: boolean
  children: React.ReactNode
}) {
  return (
    <div
      className={`rounded-2xl border p-4 shadow-sm ${
        isLight ? 'border-neutral-200 bg-white' : 'border-neutral-700 bg-neutral-900/80'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Icon className="w-4 h-4 shrink-0 opacity-80" aria-hidden />
          {title}
        </div>
        {subtitle ? (
          <span className={`text-[10px] sm:text-xs truncate max-w-[55%] ${isLight ? 'text-neutral-500' : 'text-neutral-400'}`}>
            {subtitle}
          </span>
        ) : null}
      </div>
      {children}
    </div>
  )
}

function SvgAxes({
  isLight,
  yTicks,
  xLabel,
}: {
  isLight: boolean
  yTicks: { y: number; label: string }[]
  xLabel?: string
}) {
  const stroke = isLight ? '#d4d4d8' : '#52525b'
  const text = isLight ? '#71717a' : '#a1a1aa'
  return (
    <g aria-hidden>
      {yTicks.map((t, i) => (
        <g key={i}>
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={t.y}
            y2={t.y}
            stroke={stroke}
            strokeWidth={0.5}
            strokeOpacity={0.6}
          />
          <text x={PAD.left - 6} y={t.y + 4} textAnchor="end" fill={text} fontSize={9} fontFamily="ui-monospace, monospace">
            {t.label}
          </text>
        </g>
      ))}
      {xLabel ? (
        <text
          x={W / 2}
          y={H - 4}
          textAnchor="middle"
          fill={text}
          fontSize={9}
          fontFamily="system-ui, sans-serif"
        >
          {xLabel}
        </text>
      ) : null}
    </g>
  )
}

function tickLabels(domain: [number, number], count: number, fmt: (n: number) => string): { y: number; label: string }[] {
  const [d0, d1] = domain
  const innerH = H - PAD.top - PAD.bottom
  const yScale = (v: number) => PAD.top + ((d1 - v) / (d1 - d0 || 1)) * innerH
  const out: { y: number; label: string }[] = []
  for (let i = 0; i <= count; i++) {
    const t = d0 + ((d1 - d0) * i) / count
    out.push({ y: yScale(t), label: fmt(t) })
  }
  return out
}

export function MetricsCharts({
  samples,
  isLight,
}: {
  samples: ChartHistoryPoint[]
  isLight: boolean
}) {
  const series = Array.isArray(samples) ? samples : []
  const n = series.length
  const cpuVals = series.map((p) => p.cpu)
  const heapMiB = series.map((p) => bytesToMiB(p.heapUsed))
  const rssMiB = series.map((p) => bytesToMiB(p.rss))
  const netWithRates = series.filter((p) => p.rxBps != null && p.txBps != null)
  const rxVals = netWithRates.map((p) => p.rxBps!)
  const txVals = netWithRates.map((p) => p.txBps!)
  const canDrawNet = rxVals.length >= 2

  const cpuDomain = niceYDomain(cpuVals, 0)
  const memDomain = niceYDomain([...heapMiB, ...rssMiB], 0)
  const netDomain = niceYDomain([...rxVals, ...txVals], 0)

  const cpuPath =
    n >= 2 ? buildSvgPolylinePoints(cpuVals, W, H, PAD, cpuDomain) : ''
  const memPaths =
    n >= 2 ? buildDualLinePaths(heapMiB, rssMiB, W, H, PAD, memDomain) : { pathA: '', pathB: '' }
  const rxPath =
    canDrawNet ? buildSvgPolylinePoints(rxVals, W, H, PAD, netDomain) : ''
  const txPath =
    canDrawNet ? buildSvgPolylinePoints(txVals, W, H, PAD, netDomain) : ''

  const cpuTicks = tickLabels(cpuDomain, 3, (v) => `${v.toFixed(0)}%`)
  const memTicks = tickLabels(memDomain, 3, (v) => `${v.toFixed(1)} MiB`)
  const netTicks = tickLabels(netDomain, 3, (v) => formatBytesPerSec(v))

  const last = series[n - 1]
  const lastNet = netWithRates[netWithRates.length - 1]
  const hint =
    n < 2
      ? 'Need at least 2 samples — turn on auto-refresh or press Refresh again.'
      : undefined

  const lineCpu = isLight ? '#059669' : '#34d399'
  const lineHeap = isLight ? '#2563eb' : '#60a5fa'
  const lineRss = isLight ? '#c026d3' : '#e879f9'
  const lineRx = isLight ? '#0ea5e9' : '#38bdf8'
  const lineTx = isLight ? '#ea580c' : '#fb923c'

  return (
    <div className="space-y-4">
      {hint ? (
        <p className={`text-xs ${isLight ? 'text-neutral-500' : 'text-neutral-400'}`}>{hint}</p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-1">
        <ChartFrame
          title="CPU (process)"
          icon={Cpu}
          subtitle={last ? `Last: ${last.cpu.toFixed(2)}%` : undefined}
          isLight={isLight}
        >
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-[140px] block"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="CPU usage over time"
          >
            <rect width={W} height={H} fill="transparent" />
            <SvgAxes isLight={isLight} yTicks={cpuTicks} xLabel={n >= 2 ? 'Time →' : undefined} />
            {cpuPath ? (
              <path
                d={cpuPath}
                fill="none"
                stroke={lineCpu}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <text
                x={W / 2}
                y={H / 2}
                textAnchor="middle"
                fill={isLight ? '#a1a1aa' : '#71717a'}
                fontSize={11}
              >
                Waiting for data…
              </text>
            )}
          </svg>
        </ChartFrame>

        <ChartFrame
          title="Memory (process)"
          icon={Activity}
          subtitle={
            last
              ? `Heap ${bytesToMiB(last.heapUsed).toFixed(2)} MiB · RSS ${bytesToMiB(last.rss).toFixed(2)} MiB`
              : undefined
          }
          isLight={isLight}
        >
          <div className="flex flex-wrap gap-3 text-[10px] mb-1 font-sans">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 rounded" style={{ background: lineHeap }} />
              Heap used
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 rounded" style={{ background: lineRss }} />
              RSS
            </span>
          </div>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-[140px] block"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="Memory usage over time"
          >
            <rect width={W} height={H} fill="transparent" />
            <SvgAxes isLight={isLight} yTicks={memTicks} xLabel={n >= 2 ? 'Time →' : undefined} />
            {memPaths.pathA ? (
              <>
                <path
                  d={memPaths.pathA}
                  fill="none"
                  stroke={lineHeap}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={memPaths.pathB}
                  fill="none"
                  stroke={lineRss}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            ) : (
              <text
                x={W / 2}
                y={H / 2}
                textAnchor="middle"
                fill={isLight ? '#a1a1aa' : '#71717a'}
                fontSize={11}
              >
                Waiting for data…
              </text>
            )}
          </svg>
        </ChartFrame>

        <ChartFrame
          title="Network bandwidth (host)"
          icon={Network}
          subtitle={
            lastNet
              ? `↓ ${formatBytesPerSec(lastNet.rxBps!)} · ↑ ${formatBytesPerSec(lastNet.txBps!)}`
              : 'Linux totals only — rate = Δbytes / Δtime'
          }
          isLight={isLight}
        >
          <div className="flex flex-wrap gap-3 text-[10px] mb-1 font-sans">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 rounded" style={{ background: lineRx }} />
              Receive
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 rounded" style={{ background: lineTx }} />
              Transmit
            </span>
          </div>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-[140px] block"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="Network bandwidth over time"
          >
            <rect width={W} height={H} fill="transparent" />
            {canDrawNet && (rxPath || txPath) ? (
              <>
                <SvgAxes isLight={isLight} yTicks={netTicks} xLabel={rxVals.length >= 2 ? 'Time →' : undefined} />
                <path
                  d={rxPath}
                  fill="none"
                  stroke={lineRx}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={txPath}
                  fill="none"
                  stroke={lineTx}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            ) : (
              <text
                x={W / 2}
                y={H / 2 - 6}
                textAnchor="middle"
                fill={isLight ? '#a1a1aa' : '#71717a'}
                fontSize={11}
              >
                {n < 2
                  ? 'Need 2+ samples for a graph.'
                    : !series.some((p) => p.linuxTotals)
                    ? 'No Linux interface counters — bandwidth graph unavailable on this host.'
                    : 'Need one more sample to compute bandwidth (enable auto-refresh).'}
              </text>
            )}
          </svg>
        </ChartFrame>
      </div>
    </div>
  )
}
