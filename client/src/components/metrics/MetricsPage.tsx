import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowLeft,
  Cpu,
  Gauge,
  HardDrive,
  Network,
  RefreshCw,
  Server,
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { ROUTES } from '../../routes'
import { getApiBaseUrl } from '../../lib/api'
import { MetricsCharts } from './MetricsCharts'
import { sumLinuxRxTx, type ChartHistoryPoint } from './metricsChartUtils'

export type MetricsPayload = {
  process: {
    pid: number
    uptimeSeconds: number
    memory: {
      rss: number
      heapTotal: number
      heapUsed: number
      external: number
      arrayBuffers?: number
    }
    cpuPercentApprox: number
  }
  host: {
    platform: string
    hostname: string
    loadAverage: number[]
    cpus: number
    memory: {
      totalBytes: number
      freeBytes: number
      usedBytes: number
    }
  }
  network: {
    interfaces: Array<{
      name: string
      family: string
      internal: boolean
      address: string
    }>
    linuxCumulativeBytesByInterface: Record<
      string,
      { rxBytes: number; txBytes: number }
    > | null
  }
  collectedAt: string
}

const AUTO_REFRESH_MS = 1000

function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '—'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let v = n
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i += 1
  }
  return `${v < 10 && i > 0 ? v.toFixed(1) : Math.round(v)} ${units[i]}`
}

function formatUptime(seconds: number): string {
  const s = Math.floor(seconds % 60)
  const m = Math.floor((seconds / 60) % 60)
  const h = Math.floor((seconds / 3600) % 24)
  const d = Math.floor(seconds / 86400)
  const parts: string[] = []
  if (d) parts.push(`${d}d`)
  if (h || d) parts.push(`${h}h`)
  parts.push(`${m}m`)
  parts.push(`${s}s`)
  return parts.join(' ')
}

function MetricCard({
  title,
  icon: Icon,
  children,
  isLight,
}: {
  title: string
  icon: typeof Activity
  children: React.ReactNode
  isLight: boolean
}) {
  return (
    <div
      className={`rounded-2xl border p-5 shadow-sm ${
        isLight
          ? 'border-neutral-200 bg-white text-neutral-900'
          : 'border-neutral-700 bg-neutral-900/80 text-neutral-100'
      }`}
    >
      <div className="flex items-center gap-2 mb-4 text-sm font-semibold opacity-90">
        <Icon className="w-5 h-5 shrink-0 opacity-80" aria-hidden />
        {title}
      </div>
      <div className="space-y-2 text-sm font-mono tabular-nums">{children}</div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-0.5 border-b border-neutral-200/50 dark:border-neutral-600/50 last:border-0">
      <span className="text-neutral-500 dark:text-neutral-400">{label}</span>
      <span className="text-right break-all">{value}</span>
    </div>
  )
}

const METRICS_SECRET_KEY = 'oolo_metrics_secret'

function readMetricsSecret(): string {
  try {
    return sessionStorage.getItem(METRICS_SECRET_KEY) || ''
  } catch {
    return ''
  }
}

export default function MetricsPage() {
  const { theme } = useTheme()
  const isLight = theme === 'light'

  const [data, setData] = useState<MetricsPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [autoRefresh, setAutoRefresh] = useState(false)
  const loadBusyRef = useRef(false)
  /** Named chartHistory — avoid `history`, which shadows the browser History global in some builds. */
  const [chartHistory, setChartHistory] = useState<ChartHistoryPoint[]>([])
  const lastCollectedAtRef = useRef<string | null>(null)

  /** Ops secret (server's METRICS_SECRET), kept for this tab only. */
  const [secret, setSecret] = useState(readMetricsSecret)
  const [secretDraft, setSecretDraft] = useState('')
  const secretRef = useRef(secret)
  secretRef.current = secret

  const saveSecret = (e: React.FormEvent) => {
    e.preventDefault()
    const v = secretDraft.trim()
    if (!v) return
    try {
      sessionStorage.setItem(METRICS_SECRET_KEY, v)
    } catch {
      // ignore storage failures
    }
    setSecret(v)
    setSecretDraft('')
  }

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (loadBusyRef.current) return
    loadBusyRef.current = true
    const silent = opts?.silent === true
    setError(null)
    if (!silent) setRefreshing(true)
    try {
      if (!secretRef.current) {
        setData(null)
        return
      }
      const res = await fetch(`${getApiBaseUrl()}/api/metrics`, {
        headers: { 'X-Metrics-Secret': secretRef.current },
      })
      if (res.status === 401) {
        try {
          sessionStorage.removeItem(METRICS_SECRET_KEY)
        } catch {
          // ignore
        }
        setSecret('')
        setError("Wrong metrics secret. Enter the server's METRICS_SECRET to view metrics.")
        setData(null)
        return
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        setError(
          typeof (body as { error?: string }).error === 'string'
            ? (body as { error: string }).error
            : `Request failed (${res.status})`
        )
        setData(null)
        return
      }
      const json = (await res.json()) as MetricsPayload
      setData(json)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load metrics')
      setData(null)
    } finally {
      setLoading(false)
      if (!silent) setRefreshing(false)
      loadBusyRef.current = false
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load, secret])

  useEffect(() => {
    if (!autoRefresh) return
    void load({ silent: true })
    const id = window.setInterval(() => {
      void load({ silent: true })
    }, AUTO_REFRESH_MS)
    return () => window.clearInterval(id)
  }, [autoRefresh, load])

  useEffect(() => {
    if (!data) return
    if (lastCollectedAtRef.current === data.collectedAt) return
    lastCollectedAtRef.current = data.collectedAt

    const now = Date.now()
    setChartHistory((prev) => {
      const last = prev[prev.length - 1]
      const totals = sumLinuxRxTx(data.network.linuxCumulativeBytesByInterface)
      let rxBps: number | null = null
      let txBps: number | null = null
      if (last && totals && last.linuxTotals) {
        const dt = (now - last.t) / 1000
        if (dt > 0.01) {
          rxBps = Math.max(0, (totals.rx - last.linuxTotals.rx) / dt)
          txBps = Math.max(0, (totals.tx - last.linuxTotals.tx) / dt)
        }
      }
      const linuxTotals = totals ? { rx: totals.rx, tx: totals.tx } : null
      const point: ChartHistoryPoint = {
        t: now,
        collectedAt: data.collectedAt,
        cpu: data.process.cpuPercentApprox,
        heapUsed: data.process.memory.heapUsed,
        rss: data.process.memory.rss,
        rxBps,
        txBps,
        linuxTotals,
      }
      return [...prev, point].slice(-120)
    })
  }, [data])

  const pageBg = isLight
    ? 'bg-gradient-to-b from-neutral-50 to-neutral-100 text-neutral-900'
    : 'bg-gradient-to-b from-neutral-950 to-neutral-900 text-neutral-100'

  return (
    <div className={`${pageBg} h-[100dvh] min-h-0 flex flex-col overflow-hidden`}>
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain [scrollbar-gutter:stable]">
        <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12 pb-12">
        <div className="mb-8">
          <Link
            to={ROUTES.HOME}
            className={`inline-flex items-center gap-2 text-sm mb-6 ${
              isLight ? 'text-neutral-600 hover:text-neutral-900' : 'text-neutral-400 hover:text-white'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
                  <Gauge className="w-8 h-8 text-emerald-500" />
                  Server metrics
                </h1>
                <p
                  className={`mt-2 text-sm max-w-xl ${
                    isLight ? 'text-neutral-600' : 'text-neutral-400'
                  }`}
                >
                  Live snapshot of the Oolo backend process: CPU, memory, host load, and network
                  interfaces. Needs the server&apos;s{' '}
                  <code className="text-xs px-1 rounded bg-neutral-200/80 dark:bg-neutral-800">METRICS_SECRET</code>.
                </p>
              </div>
              <div className="flex flex-col sm:items-end gap-3 shrink-0">
                <div
                  className={`flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2 ${
                    isLight ? 'border-neutral-200 bg-white/90' : 'border-neutral-600 bg-neutral-900/60'
                  }`}
                >
                  <span className={`text-sm font-medium ${isLight ? 'text-neutral-700' : 'text-neutral-200'}`}>
                    Auto-refresh (1s)
                  </span>
                  <div className="flex rounded-lg overflow-hidden border border-neutral-300 dark:border-neutral-600">
                    <button
                      type="button"
                      onClick={() => setAutoRefresh(true)}
                      className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
                        autoRefresh
                          ? isLight
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-500 text-white'
                          : isLight
                            ? 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                            : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'
                      }`}
                    >
                      On
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoRefresh(false)}
                      className={`px-3 py-1.5 text-xs font-semibold transition-colors border-l border-neutral-300 dark:border-neutral-600 ${
                        !autoRefresh
                          ? isLight
                            ? 'bg-neutral-800 text-white'
                            : 'bg-neutral-600 text-white'
                          : isLight
                            ? 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                            : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'
                      }`}
                    >
                      Off
                    </button>
                  </div>
                  {autoRefresh && (
                    <span className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                      </span>
                      Live
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void load()}
                  disabled={refreshing}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isLight
                      ? 'bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-50'
                      : 'bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50'
                  }`}
                >
                  <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
            </div>
        </div>

        {!secret && (
          <form onSubmit={saveSecret} className="flex flex-col sm:flex-row gap-2 mb-6 max-w-md">
            <input
              type="password"
              value={secretDraft}
              onChange={(e) => setSecretDraft(e.target.value)}
              placeholder="Metrics secret"
              autoComplete="off"
              className={`flex-1 rounded-xl border px-3 py-2 text-sm ${
                isLight ? 'border-neutral-300 bg-white' : 'border-neutral-600 bg-neutral-900 text-white'
              }`}
            />
            <button type="submit" className="rounded-xl px-4 py-2 text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-500">
              View metrics
            </button>
          </form>
        )}

        {secret && loading && !data && (
          <p className={isLight ? 'text-neutral-500' : 'text-neutral-400'}>Loading metrics…</p>
        )}

        {error && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm mb-6 ${
              isLight
                ? 'border-red-200 bg-red-50 text-red-900'
                : 'border-red-900/50 bg-red-950/40 text-red-200'
            }`}
          >
            {error}
          </div>
        )}

        {data && (
          <div className="space-y-6">
            <p className={`text-xs ${isLight ? 'text-neutral-500' : 'text-neutral-500'}`}>
              Collected at {new Date(data.collectedAt).toLocaleString()}
            </p>

            {chartHistory.length > 0 ? (
              <MetricsCharts samples={chartHistory} isLight={isLight} />
            ) : null}

            <div className="grid sm:grid-cols-2 gap-4">
              <MetricCard title="Process" icon={Activity} isLight={isLight}>
                <Row label="PID" value={String(data.process.pid)} />
                <Row label="Uptime" value={formatUptime(data.process.uptimeSeconds)} />
                <Row
                  label="CPU (approx.)"
                  value={`${data.process.cpuPercentApprox.toFixed(2)}%`}
                />
                <Row label="RSS" value={formatBytes(data.process.memory.rss)} />
                <Row label="Heap used" value={formatBytes(data.process.memory.heapUsed)} />
                <Row label="Heap total" value={formatBytes(data.process.memory.heapTotal)} />
                <Row label="External" value={formatBytes(data.process.memory.external)} />
                {data.process.memory.arrayBuffers != null && (
                  <Row label="Array buffers" value={formatBytes(data.process.memory.arrayBuffers)} />
                )}
              </MetricCard>

              <MetricCard title="Host" icon={Server} isLight={isLight}>
                <Row label="Hostname" value={data.host.hostname} />
                <Row label="Platform" value={data.host.platform} />
                <Row label="CPU cores" value={String(data.host.cpus)} />
                <Row
                  label="Load (1 / 5 / 15 min)"
                  value={data.host.loadAverage.map((n) => n.toFixed(2)).join(' / ')}
                />
                <Row label="RAM total" value={formatBytes(data.host.memory.totalBytes)} />
                <Row label="RAM used" value={formatBytes(data.host.memory.usedBytes)} />
                <Row label="RAM free" value={formatBytes(data.host.memory.freeBytes)} />
              </MetricCard>
            </div>

            <MetricCard title="Network interfaces" icon={Network} isLight={isLight}>
              {data.network.interfaces.length === 0 ? (
                <p className="text-neutral-500 font-sans">No interfaces reported.</p>
              ) : (
                <ul className="space-y-2 font-sans text-xs">
                  {data.network.interfaces.map((iface, i) => (
                    <li
                      key={`${iface.name}-${iface.address}-${i}`}
                      className={`rounded-lg px-3 py-2 ${
                        isLight ? 'bg-neutral-100' : 'bg-neutral-800/80'
                      }`}
                    >
                      <span className="font-semibold">{iface.name}</span>{' '}
                      <span className="text-neutral-500 dark:text-neutral-400">
                        {iface.family} · {iface.internal ? 'internal' : 'external'}
                      </span>
                      <div className="font-mono mt-1 break-all">{iface.address}</div>
                    </li>
                  ))}
                </ul>
              )}
            </MetricCard>

            {data.network.linuxCumulativeBytesByInterface &&
              Object.keys(data.network.linuxCumulativeBytesByInterface).length > 0 && (
                <MetricCard title="Linux cumulative I/O (since boot)" icon={Cpu} isLight={isLight}>
                  {Object.entries(data.network.linuxCumulativeBytesByInterface).map(([name, v]) => (
                    <Row
                      key={name}
                      label={name}
                      value={`↓ ${formatBytes(v.rxBytes)} · ↑ ${formatBytes(v.txBytes)}`}
                    />
                  ))}
                </MetricCard>
              )}

            <div
              className={`rounded-xl border px-4 py-3 text-xs ${
                isLight ? 'border-neutral-200 bg-white/80 text-neutral-600' : 'border-neutral-700 bg-neutral-900/50 text-neutral-500'
              }`}
            >
              <p className="flex items-start gap-2">
                <HardDrive className="w-4 h-4 shrink-0 mt-0.5" />
                CPU % is sampled over ~100ms and can exceed 100% on multi-core hosts. Linux RX/TX
                totals are system-wide since boot; on Windows this section is omitted. Charts use the
                last 120 samples; network bandwidth is derived from cumulative counters (Linux) between
                samples — use auto-refresh for live trends.
              </p>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  )
}
