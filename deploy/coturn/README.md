# TURN relay (coturn)

WebRTC calls fall back to this relay when a direct peer-to-peer path is blocked (CGNAT mobile
networks, strict firewalls). The backend issues short-lived credentials from
`GET /api/turn-credentials`; the browser never sees the shared secret.

## Layout

| Piece | Where |
| --- | --- |
| Compose (Coolify service) | `docker-compose.yml` in this folder |
| Config incl. secret | VPS: `/data/coolify/turn/turnserver.conf`, owner `root:65534`, mode `640` |
| Config template | `turnserver.conf.example` (no secret) |
| Backend env | `TURN_SECRET` (same value as `static-auth-secret`), `TURN_URLS`, optional `TURN_TTL_SECONDS` |

Ports: UDP/TCP `3478` (signalling) and UDP `49152-65535` (relays) must be open on the VPS.

## Abuse limits

- Each credential has a random label (`<expiry>:<random>`). coturn applies `user-quota` to that
  label, so one credential can hold at most 12 relay ports and cannot drain the pool.
- `/api/turn-credentials` is rate limited: 60 per IP and 3000 in total per 10 minutes. The client
  reuses a credential for up to 3 calls.
- Credentials expire after `TURN_TTL_SECONDS` (default 1 hour).
- The relay refuses to send to loopback, private, link-local and CGNAT ranges, and TCP relay is off.

`user-quota` must only be enabled once the backend issues random labels: with a fixed label every
credential shares one quota, which caps the whole site at 12 relays.

## Rotating the secret

1. Generate a new value: `openssl rand -hex 32`.
2. On the VPS, edit `static-auth-secret=` in `/data/coolify/turn/turnserver.conf`, then
   `docker restart coturn-<service-uuid>`.
3. Set the same value as `TURN_SECRET` on the backend in Coolify and redeploy it.

Calls already in progress keep their relay until it expires; new calls use the new secret.
