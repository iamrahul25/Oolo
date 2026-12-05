const WebSocket = require('ws')
const { v4: uuidv4 } = require('uuid')

const USERNAME_MAX_LEN = 30

function cleanUsername(raw) {
  if (typeof raw !== 'string') return null
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, USERNAME_MAX_LEN)
    .trim()
  return cleaned || null
}

/**
 * Attaches the WS server to an existing HTTP server.
 * No accounts and no filters: whoever is waiting gets paired with the next person in line.
 */
function attachWebSocketServer({ server, verifyOrigin, log, vapidPublicKey, webpush }) {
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
  const waitingQueue = [] // wsIds
  const pairs = new Map() // wsId -> peerWsId
  const pushSubscriptions = new Map() // wsId -> subscription

  function send(wsId, payload) {
    const ws = clients.get(wsId)
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload))
  }

  /** Remove `id` from its pair (if any), tell the peer, and optionally put the peer back in the queue. */
  function unpair(id, { requeuePeer }) {
    const peer = pairs.get(id)
    if (!peer) return null
    pairs.delete(id)
    pairs.delete(peer)
    send(peer, { type: 'partner_left' })
    if (requeuePeer && clients.has(peer) && !waitingQueue.includes(peer)) waitingQueue.push(peer)
    return peer
  }

  function removeFromQueue(id) {
    const idx = waitingQueue.indexOf(id)
    if (idx !== -1) waitingQueue.splice(idx, 1)
  }

  function tryPair() {
    // Drop disconnected / already-paired / duplicate entries.
    const valid = []
    for (const id of waitingQueue) {
      if (clients.has(id) && !pairs.has(id) && !valid.includes(id)) valid.push(id)
    }
    waitingQueue.length = 0
    waitingQueue.push(...valid)

    while (waitingQueue.length >= 2) {
      const a = waitingQueue.shift()
      const b = waitingQueue.shift()
      pairs.set(a, b)
      pairs.set(b, a)

      send(a, { type: 'matched', peerId: b, peerUsername: usernames.get(b) || 'Guest', initiator: true })
      send(b, { type: 'matched', peerId: a, peerUsername: usernames.get(a) || 'Guest', initiator: false })
      log(`🤝 Paired ${a.substring(0, 8)}… with ${b.substring(0, 8)}…`, 'info')
    }
  }

  /**
   * Called by POST /api/reports. Ends the reported person's call, but only when the
   * reporter and the reported session are actually paired right now.
   */
  function endCallForReport(reporterId, reportedId) {
    if (typeof reporterId !== 'string' || typeof reportedId !== 'string') return false
    if (pairs.get(reporterId) !== reportedId) return false
    send(reportedId, { type: 'force_end_call', reason: 'reported' })
    return true
  }

  wss.on('connection', (ws) => {
    const id = uuidv4()
    clients.set(id, ws)
    usernames.set(id, 'Guest')

    log(`🟢 NEW CONNECTION: User ${id.substring(0, 8)}... connected`, 'success')
    ws.send(JSON.stringify({ type: 'id', id, vapidPublicKey }))

    ws.on('message', (raw) => {
      let msg = null
      try {
        msg = JSON.parse(raw)
      } catch (_e) {
        return
      }
      const { type } = msg || {}

      if (type === 'setUsername') {
        const name = cleanUsername(msg.username)
        if (name) usernames.set(id, name)
      }

      if (type === 'pushSubscription') {
        const { subscription } = msg
        if (subscription && subscription.endpoint) pushSubscriptions.set(id, subscription)
      }

      if (type === 'pushSubscriptionUnsubscribe') {
        pushSubscriptions.delete(id)
      }

      if (type === 'ready') {
        unpair(id, { requeuePeer: false })
        removeFromQueue(id)
        if (clients.has(id)) {
          waitingQueue.push(id)
          tryPair()
        }
      }

      if (type === 'next') {
        unpair(id, { requeuePeer: true })
        removeFromQueue(id)
        waitingQueue.push(id)
        tryPair()
      }

      if (type === 'notifyLobbyWaiting') {
        const name = usernames.get(id) || 'Someone'
        const message = `${name} is waiting in the lobby. Join the call to connect.`
        const wsPayload = JSON.stringify({ type: 'lobbyWaitingNotification', userId: id, userName: name, message })

        for (const [clientId, clientWs] of clients.entries()) {
          if (clientId !== id && clientWs.readyState === WebSocket.OPEN) clientWs.send(wsPayload)
        }

        const pushPayload = JSON.stringify({ title: 'Oolo', body: message })
        for (const [clientId, subscription] of pushSubscriptions.entries()) {
          if (clientId === id) continue
          webpush.sendNotification(subscription, pushPayload).catch((err) => {
            if (err.statusCode === 410 || err.statusCode === 404) pushSubscriptions.delete(clientId)
          })
        }
      }

      if (type === 'signal') {
        const { to, data } = msg
        // Only relay signaling to the current peer.
        if (typeof to === 'string' && pairs.get(id) === to) send(to, { type: 'signal', from: id, data })
      }

      if (type === 'leave') {
        unpair(id, { requeuePeer: true })
        removeFromQueue(id)
        tryPair()
      }
    })

    ws.on('close', () => {
      clients.delete(id)
      usernames.delete(id)
      pushSubscriptions.delete(id)
      removeFromQueue(id)
      unpair(id, { requeuePeer: true })
      tryPair()
    })
  })

  return { wss, endCallForReport }
}

module.exports = { attachWebSocketServer }
