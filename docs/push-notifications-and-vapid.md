# Push Notifications & VAPID Keys

This app supports **Web Push** so that when someone in the lobby clicks **Notify others**, everyone can receive a notification even if the PWA is closed. This document explains how push works and how to set up VAPID keys.

---

## How push notifications work

1. **When a user opens the app (or PWA)**  
   The client requests notification permission, subscribes to push using the server’s **VAPID public key**, and sends the subscription object to the server over WebSocket (`pushSubscription` message). The server stores this subscription per user.

2. **When someone clicks “Notify others”**  
   The server:
   - Sends an in-app message over WebSocket to all **connected** clients (they see the in-app toast).
   - Sends a **Web Push** to all **stored push subscriptions** (so users get a system notification even when the app is closed).

3. **When the user taps the notification**  
   The service worker’s `notificationclick` handler focuses an existing app window or opens the app at `/`.

---

## VAPID keys: server only

**VAPID keys belong on the SERVER only.**

- **Server** needs both the **public** and **private** key:
  - **Private key**: used to sign and send push messages (never exposed).
  - **Public key**: sent to the client so the browser can create a push subscription; the client never sees the private key.
- **Client** never stores VAPID keys. It receives the **public key** from the server (in the WebSocket `id` message) and uses it only to call `pushManager.subscribe()`.

So you only add VAPID keys to the **server’s** `.env`, not the client’s.

---

## Which .env to use

| Variable            | Where to put it   | Purpose                                      |
|---------------------|-------------------|----------------------------------------------|
| `VAPID_PUBLIC_KEY`  | **Server** `.env` | Used by server and sent to client to subscribe |
| `VAPID_PRIVATE_KEY` | **Server** `.env` | Used by server to send push (never send to client) |

**Path:** `AnyConnect/server/.env`

Example:

```env
# Web Push (generate with: npx web-push generate-vapid-keys)
VAPID_PUBLIC_KEY=your_public_key_here
VAPID_PRIVATE_KEY=your_private_key_here
```

The **client** does not need any VAPID-related env vars; the public key is provided by the server over WebSocket.

---

## How to generate VAPID keys

Generate keys once and put them in the server’s `.env`.

### Option 1: Using web-push (recommended)

From the **server** directory:

```bash
cd server
npx web-push generate-vapid-keys
```

You’ll see output like:

```
=======================================
Public Key:
BNx...

Private Key:
y...
=======================================
```

Copy the **Public Key** value to `VAPID_PUBLIC_KEY` and the **Private Key** value to `VAPID_PRIVATE_KEY` in `server/.env`.

### Option 2: From Node

```javascript
const webpush = require('web-push');
const keys = webpush.generateVAPIDKeys();
console.log('VAPID_PUBLIC_KEY=' + keys.publicKey);
console.log('VAPID_PRIVATE_KEY=' + keys.privateKey);
```

Run this (e.g. `node -e "..."`) and add the printed lines to `server/.env`.

---

## If you don’t set VAPID in .env

If `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` are not in the server’s `.env`, the server will generate **temporary** keys on startup and log them. Push will work for that run, but:

- Keys change on every restart, so existing push subscriptions become invalid.
- You must add the logged keys to `server/.env` (or generate new ones as above) for stable behavior in production.

---

## Summary

| Topic              | Answer                                                                 |
|--------------------|------------------------------------------------------------------------|
| Where do VAPID keys go? | **Server** `.env` only (`server/.env`).                               |
| Client .env?       | No VAPID keys; client gets the public key from the server via WebSocket. |
| How to generate?   | `cd server && npx web-push generate-vapid-keys`, then copy into `server/.env`. |
| Keep private key secret? | Yes; only the server should have the private key.                    |
