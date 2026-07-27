const WebSocket = require('ws')
const { v4: uuidv4 } = require('uuid')

/**
 * Attaches the WS server to an existing HTTP server.
 * Keeps all WS message-type logic isolated from REST.
 */
function attachWebSocketServer({ server, verifyOrigin, log, prisma, withDbRetry, vapidPublicKey, webpush }) {
  const wss = new WebSocket.Server({
    server,
    verifyClient: (info) => {
      const origin = info.origin
      const allowed = verifyOrigin(origin)
      if (!allowed) {
        log(`🚫 Connection rejected from origin: ${origin}`, 'warning')
      }
      return allowed
    },
  })

  const clients = new Map() // wsId -> ws
  const usernames = new Map() // wsId -> username
  const userCountries = new Map() // wsId -> country
  const userGenders = new Map() // wsId -> gender
  const userMatchCountries = new Map() // wsId -> preferred match country (unset means Any)
  const userMatchGenders = new Map() // wsId -> preferred match gender (unset means Any)
  const dbUserIds = new Map() // wsId -> users.id (DB UUID)
  const waitingQueue = [] // wsIds
  const pairs = new Map() // wsId -> peerWsId
  const pushSubscriptions = new Map() // wsId -> subscription
  const pushSubscriptionOwners = new Map() // wsId -> dbUserId (if known)
  /** After Next, briefly avoid rematching the same two wsIds (ms). */
  const REMATCH_BLOCK_MS = 5000
  const rematchBlocks = new Map() // wsId -> Map(peerWsId -> expiryMs)

  function blockRematch(a, b) {
    if (!a || !b) return
    const expiry = Date.now() + REMATCH_BLOCK_MS
    if (!rematchBlocks.has(a)) rematchBlocks.set(a, new Map())
    if (!rematchBlocks.has(b)) rematchBlocks.set(b, new Map())
    rematchBlocks.get(a).set(b, expiry)
    rematchBlocks.get(b).set(a, expiry)
  }

  function isRematchBlocked(a, b) {
    const now = Date.now()
    const expiry = rematchBlocks.get(a)?.get(b)
    if (!expiry) return false
    if (expiry <= now) {
      rematchBlocks.get(a)?.delete(b)
      rematchBlocks.get(b)?.delete(a)
      return false
    }
    return true
  }

  function removeFromQueue(userId) {
    const idx = waitingQueue.indexOf(userId)
    if (idx !== -1) waitingQueue.splice(idx, 1)
  }

  function notifyDbUserById(dbUserId, payload) {
    if (!dbUserId) return
    for (const [wsId, mappedDbId] of dbUserIds.entries()) {
      if (mappedDbId !== dbUserId) continue
      const ws = clients.get(wsId)
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(payload))
      }
    }
  }

  function broadcastOnlineCount() {
    const count = clients.size
    const queueCount = waitingQueue.length

    // Distinct countries + per-country tallies among connected users who provided a country.
    const countryTally = new Map()
    for (const country of userCountries.values()) {
      if (typeof country !== 'string') continue
      const trimmed = country.trim()
      if (!trimmed) continue
      countryTally.set(trimmed, (countryTally.get(trimmed) || 0) + 1)
    }
    const countryCount = countryTally.size
    const countryBreakdown = Array.from(countryTally.entries())
      .map(([c, n]) => ({ country: c, count: n }))
      .sort((a, b) => b.count - a.count || a.country.localeCompare(b.country))

    const msg = JSON.stringify({ type: 'onlineCount', count, queueCount, countryCount, countryBreakdown })
    log(`Broadcasting online count: ${count}, queue: ${queueCount}`, 'info')
    for (const ws of clients.values()) {
      if (ws.readyState === WebSocket.OPEN) ws.send(msg)
    }
  }

  function broadcastQueueCount() {
    const queueCount = waitingQueue.length
    const msg = JSON.stringify({ type: 'queueCount', count: queueCount })
    log(`📊 Queue count updated: ${queueCount} users waiting`, 'info')
    for (const ws of clients.values()) {
      if (ws.readyState === WebSocket.OPEN) ws.send(msg)
    }
  }

  function tryPair() {
    // Filter out disconnected/paired users
    const validQueue = []
    for (const userId of waitingQueue) {
      if (clients.has(userId) && !pairs.has(userId) && !validQueue.includes(userId)) validQueue.push(userId)
    }
    waitingQueue.length = 0
    waitingQueue.push(...validQueue)

    function matchesPrefs(requesterWsId, peerGender, peerCountry) {
      const prefGender = userMatchGenders.get(requesterWsId) || null
      if (prefGender && peerGender !== prefGender) return false

      const prefCountry = userMatchCountries.get(requesterWsId) || null
      if (prefCountry && peerCountry !== prefCountry) return false

      return true
    }

    while (waitingQueue.length >= 2) {
      let paired = false

      // Find the first compatible pair within the queue.
      outer: for (let i = 0; i < waitingQueue.length - 1; i++) {
        for (let j = i + 1; j < waitingQueue.length; j++) {
          const a = waitingQueue[i]
          const b = waitingQueue[j]

          if (!clients.has(a) || !clients.has(b)) continue
          if (pairs.has(a) || pairs.has(b)) continue
          if (isRematchBlocked(a, b)) continue

          const countryA = userCountries.get(a) || null
          const genderA = userGenders.get(a) || null
          const countryB = userCountries.get(b) || null
          const genderB = userGenders.get(b) || null

          // Mutual filtering: both sides' selections must match the other side.
          const aAcceptsB = matchesPrefs(a, genderB, countryB)
          if (!aAcceptsB) continue
          const bAcceptsA = matchesPrefs(b, genderA, countryA)
          if (!bAcceptsA) continue

          pairs.set(a, b)
          pairs.set(b, a)

          const wa = clients.get(a)
          const wb = clients.get(b)

          const usernameA = usernames.get(a) || 'Guest'
          const usernameB = usernames.get(b) || 'Guest'

          const dbIdA = dbUserIds.get(a) || null
          const dbIdB = dbUserIds.get(b) || null

          if (wa && wa.readyState === WebSocket.OPEN) {
            wa.send(
              JSON.stringify({
                type: 'matched',
                peerId: b,
                peerUsername: usernameB,
                peerUserId: dbIdB,
                peerCountry: countryB,
                peerGender: genderB,
                initiator: true,
              })
            )
          }

          if (wb && wb.readyState === WebSocket.OPEN) {
            wb.send(
              JSON.stringify({
                type: 'matched',
                peerId: a,
                peerUsername: usernameA,
                peerUserId: dbIdA,
                peerCountry: countryA,
                peerGender: genderA,
                initiator: false,
              })
            )
          }

          // Remove both from the queue (remove higher index first).
          waitingQueue.splice(j, 1)
          waitingQueue.splice(i, 1)

          paired = true
          broadcastQueueCount()
          break outer
        }
      }

      if (!paired) break
    }
  }

  wss.on('connection', (ws) => {
    const id = uuidv4()
    ws._id = id
    clients.set(id, ws)
    usernames.set(id, 'Guest')

    log(`🟢 NEW CONNECTION: User ${id.substring(0, 8)}... connected`, 'success')
    ws.send(JSON.stringify({ type: 'id', id, vapidPublicKey }))
    broadcastOnlineCount()

    ws.on('message', async (raw) => {
      let msg = null
      try {
        msg = JSON.parse(raw)
      } catch (_e) {
        return
      }
      const { type } = msg || {}

      if (type === 'setUsername') {
        const { username, country, gender } = msg
        if (username && username.trim()) usernames.set(id, username.trim())
        if (typeof country === 'string' && country.trim()) userCountries.set(id, country.trim())
        else userCountries.delete(id)

        if (typeof gender === 'string' && gender.trim()) userGenders.set(id, gender.trim())
        else userGenders.delete(id)

        // Keep the distinct-countries stat accurate as users update their profiles.
        broadcastOnlineCount()
      }

      if (type === 'setDbUserId') {
        const { dbUserId } = msg
        if (typeof dbUserId === 'string' && dbUserId.trim()) {
          dbUserIds.set(id, dbUserId.trim())
          if (pushSubscriptions.has(id)) {
            pushSubscriptionOwners.set(id, dbUserIds.get(id) || null)
          }
        }
      }

      if (type === 'pushSubscription') {
        const { subscription } = msg
        if (subscription && subscription.endpoint) {
          pushSubscriptions.set(id, subscription)
          pushSubscriptionOwners.set(id, dbUserIds.get(id) || null)
        }
      }

      if (type === 'pushSubscriptionUnsubscribe') {
        pushSubscriptions.delete(id)
        pushSubscriptionOwners.delete(id)
      }

      if (type === 'ready') {
        const { matchGender, matchCountry } = msg
        if (typeof matchGender === 'string' && matchGender.trim()) userMatchGenders.set(id, matchGender.trim())
        else userMatchGenders.delete(id)

        if (typeof matchCountry === 'string' && matchCountry.trim()) userMatchCountries.set(id, matchCountry.trim())
        else userMatchCountries.delete(id)

        // Already in a call — ignore duplicate ready (do not tear down the pair).
        // Use next/leave to end a match intentionally.
        if (pairs.has(id)) {
          return
        }

        removeFromQueue(id)

        if (clients.has(id)) {
          const dbUserId = dbUserIds.get(id) || null
          if (dbUserId) {
            try {
              const user = await withDbRetry(() =>
                prisma.user.findUnique({
                  where: { id: dbUserId },
                  select: { reportedCount: true },
                })
              )
              const reportedCount = user?.reportedCount ?? 0
              if (reportedCount > 3) {
                ws.send(JSON.stringify({ type: 'report_blocked', reported_count: reportedCount }))
                return
              }
            } catch (e) {
              log(`⚠️ Failed to check reported_count for user ${id.substring(0, 8)}...: ${e.message}`, 'warning')
            }
          }

          waitingQueue.push(id)
          broadcastQueueCount()
          tryPair()
        }
      }

      // Ordered Next handshake: unpair + notify partner only.
      // Do NOT requeue either side or tryPair here — each client sends ready when local cleanup is done.
      if (type === 'next') {
        const peer = pairs.get(id)
        if (pairs.has(id)) pairs.delete(id)
        if (peer) {
          pairs.delete(peer)
          blockRematch(id, peer)
          const pws = clients.get(peer)
          if (pws && pws.readyState === WebSocket.OPEN) {
            pws.send(JSON.stringify({ type: 'partner_left' }))
          }
        }

        removeFromQueue(id)
        broadcastQueueCount()
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'next_ok' }))
        }
      }

      if (type === 'notifyLobbyWaiting') {
        const name = usernames.get(id) || 'Someone'
        const message = `${name} is waiting in the lobby. Join the call to connect.`
        const wsPayload = JSON.stringify({ type: 'lobbyWaitingNotification', userId: id, userName: name, message })

        for (const [clientId, clientWs] of clients.entries()) {
          if (clientId !== id && clientWs.readyState === WebSocket.OPEN) clientWs.send(wsPayload)
        }

        const pushPayload = JSON.stringify({ title: 'Oolo', body: message })
        const senderDbId = dbUserIds.get(id) || null
        for (const [clientId, subscription] of pushSubscriptions.entries()) {
          if (clientId === id) continue
          if (senderDbId && pushSubscriptionOwners.get(clientId) === senderDbId) continue
          webpush.sendNotification(subscription, pushPayload).catch((err) => {
            if (err.statusCode === 410 || err.statusCode === 404) {
              pushSubscriptions.delete(clientId)
              pushSubscriptionOwners.delete(clientId)
            }
          })
        }
      }

      if (type === 'signal') {
        const { to, data } = msg
        const target = clients.get(to)
        if (target && target.readyState === WebSocket.OPEN) {
          target.send(JSON.stringify({ type: 'signal', from: id, data }))
        }
      }

      if (type === 'leave') {
        const peer = pairs.get(id)
        if (peer) {
          pairs.delete(id)
          pairs.delete(peer)
          const pws = clients.get(peer)
          if (pws && pws.readyState === WebSocket.OPEN) {
            pws.send(JSON.stringify({ type: 'partner_left' }))
          }
        }

        removeFromQueue(id)
        broadcastQueueCount()
      }
    })

    ws.on('close', () => {
      clients.delete(id)
      usernames.delete(id)
      userCountries.delete(id)
      userGenders.delete(id)
      userMatchCountries.delete(id)
      userMatchGenders.delete(id)
      rematchBlocks.delete(id)

      removeFromQueue(id)

      const peer = pairs.get(id)
      if (peer) {
        pairs.delete(id)
        pairs.delete(peer)
        const pws = clients.get(peer)
        if (pws && pws.readyState === WebSocket.OPEN) {
          pws.send(JSON.stringify({ type: 'partner_left' }))
        }
      }

      broadcastOnlineCount()
      broadcastQueueCount()
    })
  })

  return { wss, notifyDbUserById }
}

module.exports = { attachWebSocketServer }

