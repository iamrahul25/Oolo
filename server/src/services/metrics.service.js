const os = require('os')
const fs = require('fs')

/**
 * Approximate process CPU % over `sampleMs` (wall time). Can exceed 100 on multi-core.
 */
async function sampleProcessCpuPercent(sampleMs = 100) {
  const t0 = process.hrtime.bigint()
  const c0 = process.cpuUsage()
  await new Promise((r) => setTimeout(r, sampleMs))
  const diff = process.cpuUsage(c0)
  const elapsedNs = Number(process.hrtime.bigint() - t0)
  const wallUs = elapsedNs / 1000
  const cpuUs = diff.user + diff.system
  if (wallUs <= 0) return 0
  return (cpuUs / wallUs) * 100
}

function summarizeNetworkInterfaces() {
  const raw = os.networkInterfaces() || {}
  const list = []
  for (const name of Object.keys(raw)) {
    for (const addr of raw[name] || []) {
      list.push({
        name,
        family: addr.family,
        internal: addr.internal,
        address: addr.address,
      })
    }
  }
  return list
}

/** Linux cumulative RX/TX bytes per iface since boot (null on other OS or read error). */
function readLinuxProcNetDev() {
  try {
    const content = fs.readFileSync('/proc/net/dev', 'utf8')
    const lines = content.trim().split('\n').slice(2)
    const interfaces = {}
    for (const line of lines) {
      const m = line.match(/^\s*([^:]+):\s*(.*)$/)
      if (!m) continue
      const iface = m[1].trim()
      const parts = m[2].trim().split(/\s+/)
      if (parts.length >= 9) {
        interfaces[iface] = {
          rxBytes: parseInt(parts[0], 10),
          txBytes: parseInt(parts[8], 10),
        }
      }
    }
    return interfaces
  } catch {
    return null
  }
}

async function buildMetricsPayload() {
  const mem = process.memoryUsage()
  const cpuPercentProcess = await sampleProcessCpuPercent(100)
  const totalMem = os.totalmem()
  const freeMem = os.freemem()
  const linuxNet = readLinuxProcNetDev()

  return {
    process: {
      pid: process.pid,
      uptimeSeconds: Math.floor(process.uptime()),
      memory: {
        rss: mem.rss,
        heapTotal: mem.heapTotal,
        heapUsed: mem.heapUsed,
        external: mem.external,
        arrayBuffers: mem.arrayBuffers,
      },
      cpuPercentApprox: Math.round(cpuPercentProcess * 100) / 100,
    },
    host: {
      platform: os.platform(),
      hostname: os.hostname(),
      loadAverage: os.loadavg(),
      cpus: os.cpus().length,
      memory: {
        totalBytes: totalMem,
        freeBytes: freeMem,
        usedBytes: totalMem - freeMem,
      },
    },
    network: {
      interfaces: summarizeNetworkInterfaces(),
      linuxCumulativeBytesByInterface: linuxNet,
    },
    collectedAt: new Date().toISOString(),
  }
}

module.exports = { buildMetricsPayload }
