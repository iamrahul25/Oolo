# Oolo - Video Chat App

A React web application similar to OmeTV/Omegle that allows users to connect with random people via peer-to-peer video and audio calls with real-time chat support.

## Features

- 🎥 **Video & Audio Calling**: Real-time peer-to-peer video and audio communication
- 💬 **Chat Support**: Text messaging alongside video calls
- 🔄 **Next Button**: Connect with new people instantly
- 🙌 **No sign-up**: No accounts, no filters — anyone can connect with anyone. Pick an optional nickname and go
- 🚀 **WebRTC**: Peer-to-peer connections (no server load for media)
- 🎨 **Modern UI**: Beautiful, responsive design

## Architecture

- **Client**: React + Vite frontend
- **Server**: Node.js WebSocket signaling server (only handles user matching and signaling)
- **WebRTC**: Peer-to-peer media connections (audio, video, and data)

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn

## Quick Start: `app.py` launcher

`app.py` at the repo root runs, sets up and checks everything from one menu. It needs Python 3.8+ and Node.js, and uses only the Python standard library.

```bash
python app.py          # interactive menu
python app.py 1        # run an option directly by number...
python app.py dev      # ...or by alias
python app.py --help   # list all options and aliases
```

| # | Option | Alias |
|---|--------|-------|
| 1 | Run full app (backend + frontend, labelled output, Ctrl+C stops both) | `dev` |
| 2 | Run frontend only | `frontend` |
| 3 | Run backend only (nodemon) | `backend` |
| 4 | Preview production build (build, then backend + `vite preview`) | `preview` |
| 5 | Install dependencies (root, server, client) + generate Prisma client | `install` |
| 6 | Check environment & config (tools, deps, `.env` values, ports) | `check` |
| 7 | Create missing `server/.env` / `client/.env` from templates (never overwrites) | `env` |
| 8–11 | Prisma: generate client, `migrate deploy`, `migrate dev`, Studio | `generate`, `migrate`, `migrate-dev`, `studio` |
| 12–15 | Lint, production build, secret scan, pre-push checks | `lint`, `build`, `secrets`, `prepush` |
| 16 | Free dev ports 4001 / 5173 / 4173 / 5555 (asks before stopping anything) | `ports` |

First run on a new machine: `python app.py install`, then `python app.py env` (then set `DATABASE_URL` in `server/.env`), then `python app.py check`, then `python app.py dev`. The run options check for missing dependencies and `.env` values before they start anything. If the backend (4001) or frontend (5173) port is busy, they ask whether to stop what's using it (including its npm / nodemon launcher) or start on the next free port; when a port moves, the backend's `ALLOWED_ORIGINS` and the frontend's `VITE_SIGNALING_SERVER_URL` are adjusted for that run, so the two still talk to each other. Vite runs with `--strictPort`, so the URL shown is the port it really uses.

## Installation & Setup

### 1. Install Server Dependencies

```bash
cd server
npm install
```

### 2. Install Client Dependencies

```bash
cd client
npm install
```

### 3. Git hooks (optional)

The repo includes a **pre-push** hook that runs a **secret scan** (Secretlint on tracked `client/` and `server/` files) and client ESLint. Install root dev dependencies once, then point Git at `.husky`:

```bash
npm install
git config core.hooksPath .husky
```

To push without the hook (emergencies only): `git push --no-verify`.

## Running the Application

### Start the Signaling Server

In the `server` directory:

```bash
npm start
```

The server will run on `ws://localhost:4000` by default.

### Start the Client

In the `client` directory (in a separate terminal):

```bash
npm run dev
```

The client will be available at `http://localhost:5173` (or the port shown by Vite).

## No Accounts

Oolo has no sign-in. The start page (`/start`) asks for an optional nickname (kept in the browser's localStorage) and an 18+ confirmation, then puts you in the queue. The server pairs whoever is waiting, first come first served, with no gender or country filters.

- The database only stores **reports** (issue type, details, severity, status). There is no `users` table; see the `20261205120000_remove_accounts` migration.
- Reporting someone ends their call with you. `POST /api/reports` takes the reporter's and reported person's signaling session ids, and the server only ends the call when those two sessions are actually paired.
- `GET /api/metrics` is off unless `METRICS_SECRET` is set; send it as the `X-Metrics-Secret` header (the `/metrics` page asks for it).
- To test a call against yourself, open two browser tabs.

## How to Use

1. **Start Page**:
   - Optionally enter a nickname and confirm you're 18+
   - Click "Start meeting people" to begin

2. **Call Page**:
   - Wait for the system to match you with another user
   - Once connected, you can see and hear each other
   - Use the chat panel on the side to send messages
   - Toggle video/audio using the control buttons
   - Click "Next" to connect with a different user
   - Click "End Call" to return to the home page

## Technical Details

- **Signaling Server**: WebSocket-based server that matches users and facilitates WebRTC signaling
- **WebRTC**: Uses STUN servers for NAT traversal (Google's public STUN servers)
- **Data Channel**: WebRTC data channel for peer-to-peer chat
- **Media Streams**: Direct peer-to-peer video and audio streams

## Production Considerations

For production deployment, consider:

- ✅ HTTPS/WSS (required for WebRTC in production)
- ✅ TURN servers (for users behind restrictive NATs/firewalls)
- ✅ Rate limiting and abuse prevention
- ✅ Error handling and reconnection logic
- ✅ Content moderation
- ✅ Server-side logging and monitoring

## Project Structure

```
Oolo/
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── HomePage.jsx
│   │   │   ├── HomePage.css
│   │   │   ├── CallPage.jsx
│   │   │   └── CallPage.css
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── index.html
│   └── package.json
├── server/
│   ├── index.js
│   └── package.json
└── README.md
```

## License

This project is for educational purposes.
