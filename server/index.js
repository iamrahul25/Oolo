// Load environment variables from .env file
require('dotenv').config();

const http = require('http');
const express = require('express');
const cors = require('cors');
const WebSocket = require('ws');
const { createAuthRouter } = require('./auth');
const { pool } = require('./db');
const { v4: uuidv4 } = require('uuid');
const webpush = require('web-push');

const PORT = process.env.PORT || 4001;

// VAPID keys for Web Push (required for PWA push when app is closed)
let vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
let vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
if (!vapidPublicKey || !vapidPrivateKey) {
  const keys = webpush.generateVAPIDKeys();
  vapidPublicKey = keys.publicKey;
  vapidPrivateKey = keys.privateKey;
  console.warn('VAPID keys not in .env. Generated temporary keys (add to .env for production):');
  console.warn('VAPID_PUBLIC_KEY=' + vapidPublicKey);
  console.warn('VAPID_PRIVATE_KEY=' + vapidPrivateKey);
}
webpush.setVapidDetails('mailto:support@Oolo.app', vapidPublicKey, vapidPrivateKey);

// Get allowed origins from environment variable (comma-separated)
// Supports both development and production URLs
if (!process.env.ALLOWED_ORIGINS) {
  throw new Error('ALLOWED_ORIGINS environment variable is required. Please set it in your .env file.');
}
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS.split(',').map(origin => origin.trim());

// Helper function for colored console logs
function log(message, type = 'info') {
  const colors = {
    info: '\x1b[36m',    // Cyan
    success: '\x1b[32m', // Green
    warning: '\x1b[33m', // Yellow
    error: '\x1b[31m',   // Red
    reset: '\x1b[0m'
  };
  const timestamp = new Date().toISOString();
  console.log(`${colors[type]}[${timestamp}] ${message}${colors.reset}`);
}

// Origin verification function for CORS
function verifyOrigin(origin) {
  if (!origin) {
    // Allow connections without origin (e.g., Postman, curl)
    // In production, you might want to return false here
    return true;
  }
  
  // Check if origin is in allowed list
  const isAllowed = ALLOWED_ORIGINS.some(allowedOrigin => {
    // Support wildcard subdomains (e.g., *.vercel.app)
    if (allowedOrigin.includes('*')) {
      const pattern = allowedOrigin.replace(/\*/g, '.*');
      const regex = new RegExp(`^${pattern}$`);
      return regex.test(origin);
    }
    return origin === allowedOrigin;
  });
  
  return isAllowed;
}

// HTTP app: Google auth + protected routes (same port as WebSocket via upgrade)
const app = express();
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || verifyOrigin(origin)) callback(null, true);
      else callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '256kb' }));

const server = http.createServer(app);

const wss = new WebSocket.Server({
  server,
  verifyClient: (info) => {
    const origin = info.origin;
    const allowed = verifyOrigin(origin);
    if (!allowed) {
      log(`🚫 Connection rejected from origin: ${origin}`, 'warning');
    }
    return allowed;
  },
});

const clients = new Map(); // id -> ws
const usernames = new Map(); // id -> username
const userCountries = new Map(); // id -> country name
const userGenders = new Map(); // id -> gender
const dbUserIds = new Map(); // id -> users.id (DB UUID), set by the frontend after auth
const waitingQueue = []; // ids
const pairs = new Map(); // id -> peerId
const pushSubscriptions = new Map(); // id -> push subscription object (for Web Push when PWA is closed)
const pushSubscriptionOwners = new Map(); // ws id -> dbUserId (if known) for "exclude sender" logic

/**
 * Notify a connected websocket client by its DB UUID.
 * Used for actions coming from HTTP routes (e.g. /api/reports).
 */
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

app.use(createAuthRouter(log, notifyDbUserById));

function broadcastOnlineCount() {
  const count = clients.size;
  const queueCount = waitingQueue.length;
  const msg = JSON.stringify({ type: 'onlineCount', count, queueCount });
  log(`Broadcasting online count: ${count}, queue: ${queueCount}`, 'info');
  logWaitingQueue();
  for (const ws of clients.values()) {
    if (ws.readyState === WebSocket.OPEN) ws.send(msg);
  }
}

function broadcastQueueCount() {
  const queueCount = waitingQueue.length;
  const msg = JSON.stringify({ type: 'queueCount', count: queueCount });
  log(`📊 Queue count updated: ${queueCount} users waiting`, 'info');
  logWaitingQueue();
  for (const ws of clients.values()) {
    if (ws.readyState === WebSocket.OPEN) ws.send(msg);
  }
}

function logWaitingQueue() {
  if (waitingQueue.length === 0) {
    log(`   📭 Waiting Queue: [EMPTY]`, 'info');
  } else {
    const queueIds = waitingQueue.map(id => id.substring(0, 8) + '...').join(', ');
    log(`   📋 Waiting Queue (${waitingQueue.length} users): [${queueIds}]`, 'info');
    log(`   📋 Full Queue IDs: [${waitingQueue.map(id => id).join(', ')}]`, 'info');
  }
}

function tryPair() {
  log(`🔄 Attempting to pair users... Current queue length: ${waitingQueue.length}`, 'info');
  logWaitingQueue();
  
  // Filter out users who are already paired or disconnected
  const validQueue = [];
  for (let i = 0; i < waitingQueue.length; i++) {
    const userId = waitingQueue[i];
    // Check if user is still connected and not already paired
    if (clients.has(userId) && !pairs.has(userId)) {
      // Check if user is not already in validQueue (avoid duplicates)
      if (!validQueue.includes(userId)) {
        validQueue.push(userId);
      }
    }
  }
  
  // Update waitingQueue to only contain valid users
  waitingQueue.length = 0;
  waitingQueue.push(...validQueue);
  
  log(`   After filtering: ${waitingQueue.length} valid users in queue`, 'info');
  logWaitingQueue();
  
  while (waitingQueue.length >= 2) {
    const a = waitingQueue.shift();
    const b = waitingQueue.shift();
    
    // Double-check that both users are still valid (not disconnected or already paired)
    if (!clients.has(a) || !clients.has(b)) {
      if (clients.has(a) && !pairs.has(a)) waitingQueue.unshift(a);
      if (clients.has(b) && !pairs.has(b)) waitingQueue.unshift(b);
      log(`⚠️  Skipping pair - one or both users disconnected`, 'warning');
      continue;
    }
    
    // Check if either user is already paired (shouldn't happen after filtering, but double-check)
    if (pairs.has(a) || pairs.has(b)) {
      log(`⚠️  Skipping pair - one or both users already paired`, 'warning');
      log(`   User A (${a.substring(0, 8)}...) paired: ${pairs.has(a)}`, 'warning');
      log(`   User B (${b.substring(0, 8)}...) paired: ${pairs.has(b)}`, 'warning');
      // Put them back if not paired
      if (!pairs.has(a)) waitingQueue.unshift(a);
      if (!pairs.has(b)) waitingQueue.unshift(b);
      continue;
    }
    
    // Both users are valid and not paired - create the pair
    pairs.set(a, b);
    pairs.set(b, a);
    const wa = clients.get(a);
    const wb = clients.get(b);
    
    const usernameA = usernames.get(a) || 'Guest';
    const usernameB = usernames.get(b) || 'Guest';
    const dbIdA = dbUserIds.get(a) || null;
    const dbIdB = dbUserIds.get(b) || null;
    
    log(`🔗 PAIRED: ${usernameA} (${a.substring(0, 8)}...) ↔ ${usernameB} (${b.substring(0, 8)}...)`, 'success');
    log(`   → ${usernameA} (${a.substring(0, 8)}...) is INITIATOR`, 'info');
    log(`   → ${usernameB} (${b.substring(0, 8)}...) is RECEIVER`, 'info');
    
    const countryB = userCountries.get(b) || null;
    const genderB = userGenders.get(b) || null;
    const countryA = userCountries.get(a) || null;
    const genderA = userGenders.get(a) || null;

    if (wa && wa.readyState === WebSocket.OPEN) {
      wa.send(JSON.stringify({ 
        type: 'matched', 
        peerId: b, 
        peerUsername: usernameB,
        peerDbId: dbIdB,
        peerCountry: countryB,
        peerGender: genderB,
        initiator: true 
      }));
      log(`   ✓ Sent 'matched' to ${usernameA} (initiator)`, 'success');
    }
    if (wb && wb.readyState === WebSocket.OPEN) {
      wb.send(JSON.stringify({ 
        type: 'matched', 
        peerId: a, 
        peerUsername: usernameA,
        peerDbId: dbIdA,
        peerCountry: countryA,
        peerGender: genderA,
        initiator: false 
      }));
      log(`   ✓ Sent 'matched' to ${usernameB} (receiver)`, 'success');
    }
    
    // Broadcast updated queue count after pairing
    broadcastQueueCount();
  }
  
  if (waitingQueue.length > 0 && waitingQueue.length < 2) {
    log(`⏳ Waiting for more users... ${waitingQueue.length} user(s) in queue`, 'info');
    logWaitingQueue();
  }
}

wss.on('connection', (ws) => {
  const id = uuidv4();
  ws._id = id;
  clients.set(id, ws);
  // Set default username
  usernames.set(id, 'Guest');
  log(`🟢 NEW CONNECTION: User ${id.substring(0, 8)}... connected`, 'success');
  log(`   Total clients: ${clients.size}`, 'info');
  ws.send(JSON.stringify({ type: 'id', id, vapidPublicKey }));
  broadcastOnlineCount();

  ws.on('message', async (raw) => {
    let msg = null;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    const { type } = msg;

    if (type === 'setUsername') {
      const { username, country, gender } = msg;
      if (username && username.trim()) {
        usernames.set(id, username.trim());
        log(`📝 User ${id.substring(0, 8)}... set username to: ${username.trim()}`, 'info');
      }
      if (country != null) userCountries.set(id, country);
      if (gender != null) userGenders.set(id, gender);
    }

    if (type === 'setDbUserId') {
      const { dbUserId } = msg;
      if (typeof dbUserId === 'string' && dbUserId.trim()) {
        dbUserIds.set(id, dbUserId.trim());
        log(`🗂️  User ${id.substring(0, 8)}... set DB user id to: ${dbUserId.trim().substring(0, 8)}...`, 'info');
        // If a push subscription was already registered for this ws id, update ownership
        if (pushSubscriptions.has(id)) {
          pushSubscriptionOwners.set(id, dbUserIds.get(id) || null);
        }
      }
    }

    if (type === 'pushSubscription') {
      const { subscription } = msg;
      if (subscription && subscription.endpoint) {
        pushSubscriptions.set(id, subscription);
        pushSubscriptionOwners.set(id, dbUserIds.get(id) || null);
        log(`📱 Push subscription registered for user ${id.substring(0, 8)}...`, 'info');
      }
    }

    if (type === 'pushSubscriptionUnsubscribe') {
      // Client explicitly disabled notifications: remove the stored subscription
      // so the server stops sending pushes even when the PWA is closed.
      pushSubscriptions.delete(id);
      pushSubscriptionOwners.delete(id);
      log(`🔕 Push subscription removed for user ${id.substring(0, 8)}...`, 'info');
    }

    if (type === 'ready') {
      // Ensure user is not in pairs - if they are, clean up first
      if (pairs.has(id)) {
        log(`⚠️  User ${id.substring(0, 8)}... is still paired, removing from pairs first`, 'warning');
        const peer = pairs.get(id);
        pairs.delete(id);
        if (peer) {
          pairs.delete(peer);
          const pws = clients.get(peer);
          if (pws && pws.readyState === WebSocket.OPEN) {
            pws.send(JSON.stringify({ type: 'partner_left' }));
            log(`   📤 Sent 'partner_left' to User ${peer.substring(0, 8)}...`, 'info');
          }
        }
      }

      const queueIdx = waitingQueue.indexOf(id);
      if (queueIdx !== -1) {
        waitingQueue.splice(queueIdx, 1);
        log(`🗑️  Removed User ${id.substring(0, 8)}... (${id}) from queue (was already there)`, 'info');
        logWaitingQueue();
      }

      if (!pairs.has(id) && clients.has(id)) {
        // Before joining the waiting queue, enforce block based on user reports.
        // If reported_count > 3, do not enqueue and notify the client.
        const dbUserId = dbUserIds.get(id) || null;
        if (dbUserId) {
          try {
            const result = await pool.query('SELECT reported_count FROM users WHERE id = $1', [dbUserId]);
            const reportedCount = Number(result.rows?.[0]?.reported_count ?? 0);
            if (reportedCount > 3) {
              log(`⛔ REPORT BLOCK: User ${id.substring(0, 8)}... reported_count=${reportedCount}`, 'warning');
              ws.send(JSON.stringify({ type: 'report_blocked', reported_count: reportedCount }));
              return;
            }
          } catch (e) {
            // Fail-open: if DB lookup fails, allow queueing rather than blocking users.
            log(`⚠️ Failed to check reported_count for user ${id.substring(0, 8)}...: ${e.message}`, 'warning');
          }
        }

        waitingQueue.push(id);
        log(`📋 User ${id.substring(0, 8)}... (${id}) added to waiting queue`, 'info');
        log(`   Queue length: ${waitingQueue.length}`, 'info');
        logWaitingQueue();
        broadcastQueueCount();
        tryPair();
      } else {
        if (pairs.has(id)) {
          log(`⚠️  User ${id.substring(0, 8)}... is still paired, cannot add to queue`, 'warning');
        }
        if (!clients.has(id)) {
          log(`⚠️  User ${id.substring(0, 8)}... is not connected, cannot add to queue`, 'warning');
        }
      }
    }

    if (type === 'next') {
      const peer = pairs.get(id);
      log(`⏭️  NEXT REQUEST: User ${id.substring(0, 8)}... wants new partner`, 'warning');
      if (pairs.has(id)) pairs.delete(id);
      if (peer) {
        pairs.delete(peer);
        log(`   ✂️  Unpaired: User ${id.substring(0, 8)}... ↔ User ${peer.substring(0, 8)}...`, 'info');
        
        // notify peer
        const pws = clients.get(peer);
        if (pws && pws.readyState === WebSocket.OPEN) {
          pws.send(JSON.stringify({ type: 'partner_left' }));
          log(`   📤 Sent 'partner_left' to User ${peer.substring(0, 8)}...`, 'info');
          
          // Also requeue the peer automatically so they can find a new match
          const peerQueueIdx = waitingQueue.indexOf(peer);
          if (peerQueueIdx === -1) {
            waitingQueue.push(peer);
            log(`   📋 Requeued User ${peer.substring(0, 8)}... (${peer}) automatically`, 'info');
          }
        }
      }
      
      // Remove from queue if already there (to avoid duplicates)
      const queueIdx = waitingQueue.indexOf(id);
      if (queueIdx !== -1) {
        waitingQueue.splice(queueIdx, 1);
        log(`   🗑️  Removed User ${id.substring(0, 8)}... (${id}) from queue (was already there)`, 'info');
        logWaitingQueue();
      }
      
      // Place requester back in queue (at the end)
      waitingQueue.push(id);
      log(`   📋 Requeued User ${id.substring(0, 8)}... (${id})`, 'info');
      log(`   Queue length: ${waitingQueue.length}`, 'info');
      logWaitingQueue();
      broadcastQueueCount();
      
      // Try to pair immediately
      tryPair();
    }

    if (type === 'notifyLobbyWaiting') {
      const name = usernames.get(id) || 'Someone';
      const message = `${name} is waiting in the lobby. Join the call to connect.`;
      log(`🔔 User ${id.substring(0, 8)}... (${name}) requested to notify others: someone is waiting in lobby`, 'info');
      const wsPayload = JSON.stringify({
        type: 'lobbyWaitingNotification',
        userId: id,
        userName: name,
        message
      });
      for (const [clientId, clientWs] of clients.entries()) {
        if (clientId !== id && clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(wsPayload);
        }
      }
      // Web Push to all registered subscriptions (delivers even when PWA is closed)
      const pushPayload = JSON.stringify({ title: 'Oolo', body: message });
      const senderDbId = dbUserIds.get(id) || null;
      for (const [clientId, subscription] of pushSubscriptions.entries()) {
        if (clientId === id) continue;
        // Prevent sending the push back to the sender (even if their ws id has changed).
        if (senderDbId && pushSubscriptionOwners.get(clientId) === senderDbId) continue;
        webpush.sendNotification(subscription, pushPayload).catch((err) => {
          if (err.statusCode === 410 || err.statusCode === 404) {
            pushSubscriptions.delete(clientId);
            pushSubscriptionOwners.delete(clientId);
            log(`📱 Removed expired push subscription for ${clientId.substring(0, 8)}...`, 'info');
          } else {
            log(`📱 Push failed for ${clientId.substring(0, 8)}...: ${err.message}`, 'warning');
          }
        });
      }
    }

    if (type === 'signal') {
      // forward signaling data to target
      const { to, data } = msg;
      const signalType = data?.type || 'unknown';
      log(`📡 SIGNAL: User ${id.substring(0, 8)}... → User ${to.substring(0, 8)}... (${signalType})`, 'info');
      
      // Verify that users are actually paired (security check)
      const expectedPeer = pairs.get(id);
      if (expectedPeer && expectedPeer !== to) {
        log(`   ⚠️  WARNING: User ${id.substring(0, 8)}... trying to signal to ${to.substring(0, 8)}... but paired with ${expectedPeer.substring(0, 8)}...`, 'warning');
      }
      
      const target = clients.get(to);
      if (target && target.readyState === WebSocket.OPEN) {
        target.send(JSON.stringify({ type: 'signal', from: id, data }));
        log(`   ✓ Signal forwarded successfully`, 'success');
      } else {
        log(`   ✗ Target user ${to.substring(0, 8)}... not found or connection closed`, 'error');
      }
    }

    if (type === 'leave') {
      log(`🚪 LEAVE: User ${id.substring(0, 8)}... is leaving`, 'warning');
      const peer = pairs.get(id);
      if (peer) {
        pairs.delete(id);
        pairs.delete(peer);
        log(`   ✂️  Unpaired: User ${id.substring(0, 8)}... ↔ User ${peer.substring(0, 8)}...`, 'info');
        const pws = clients.get(peer);
        if (pws && pws.readyState === WebSocket.OPEN) {
          pws.send(JSON.stringify({ type: 'partner_left' }));
          log(`   📤 Sent 'partner_left' to User ${peer.substring(0, 8)}...`, 'info');
          if (!waitingQueue.includes(peer)) {
            waitingQueue.push(peer);
            log(`   📋 Requeued User ${peer.substring(0, 8)}... (${peer})`, 'info');
            logWaitingQueue();
          }
        }
      }
      // remove from queue if present
      const idx = waitingQueue.indexOf(id);
      if (idx !== -1) {
        waitingQueue.splice(idx, 1);
        log(`   🗑️  Removed User ${id.substring(0, 8)}... (${id}) from queue`, 'info');
        logWaitingQueue();
      }
      broadcastQueueCount();
    }
  });

  ws.on('close', () => {
    const username = usernames.get(id) || 'Guest';
    log(`🔴 DISCONNECT: ${username} (${id.substring(0, 8)}...) disconnected`, 'error');
    clients.delete(id);
    usernames.delete(id);
    userCountries.delete(id);
    userGenders.delete(id);
    // IMPORTANT:
    // Do NOT delete `pushSubscriptions` here.
    // Web Push is delivered by the browser's Service Worker and must work even when the PWA/tab is fully closed,
    // which means this WebSocket is no longer connected.
    log(`   Total clients: ${clients.size}`, 'info');
    const idx = waitingQueue.indexOf(id);
    if (idx !== -1) {
      waitingQueue.splice(idx, 1);
      log(`   🗑️  Removed User ${id.substring(0, 8)}... (${id}) from queue`, 'info');
      logWaitingQueue();
    }
    
    // notify peer if paired
    const peer = pairs.get(id);
    if (peer) {
      pairs.delete(id);
      pairs.delete(peer);
      log(`   ✂️  Unpaired: User ${id.substring(0, 8)}... ↔ User ${peer.substring(0, 8)}...`, 'info');
      const pws = clients.get(peer);
      if (pws && pws.readyState === WebSocket.OPEN) {
        pws.send(JSON.stringify({ type: 'partner_left' }));
        log(`   📤 Sent 'partner_left' to User ${peer.substring(0, 8)}...`, 'info');
        if (!waitingQueue.includes(peer)) {
          waitingQueue.push(peer);
          log(`   📋 Requeued User ${peer.substring(0, 8)}... (${peer})`, 'info');
          logWaitingQueue();
        }
      }
    }
    broadcastOnlineCount();
    broadcastQueueCount();
  });
});

async function ensureDatabaseConnection() {
  if (!process.env.DATABASE_URL) {
    log('DATABASE_URL is not set. Set it in .env to connect to Postgres.', 'error');
    process.exit(1);
  }
  try {
    await pool.query('SELECT 1');
    log('Database connection successful.', 'success');
  } catch (err) {
    log('Failed to connect to database.', 'error');
    console.error('Error:', err.message);
    process.exit(1);
  }
  // Ensure required tables exist (run migrations if not)
  const tableCheck = await pool.query(
    `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users'`
  );
  if (tableCheck.rows.length === 0) {
    log('The "users" table does not exist. Run migrations first.', 'error');
    console.error('  From the server directory run:  npm run db:migrate');
    process.exit(1);
  }
}

ensureDatabaseConnection()
  .then(() => {
    server.listen(PORT, () => {
      log(`🚀 HTTP + WebSocket server on port ${PORT}`, 'success');
      log(`   REST: http://0.0.0.0:${PORT}/api/health  POST /auth/google  GET /api/me (Bearer JWT)`, 'info');
      log(`   WS:   ws://0.0.0.0:${PORT}`, 'info');
      log(`🌐 Allowed origins: ${ALLOWED_ORIGINS.join(', ')}`, 'info');
      log('   DB: Connected to Postgres (users table).', 'info');
    });
  })
  .catch((err) => {
    console.error('Startup failed:', err);
    process.exit(1);
  });

