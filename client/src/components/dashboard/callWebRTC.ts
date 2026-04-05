/**
 * callWebRTC.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * WebRTC helpers for the 1:1 call flow: peer connection, ICE, signaling,
 * and media encoding.
 *
 * ══ Full WebRTC Connection Flow (Steps 01 → 28) ══════════════════════════════
 *
 *  ── Phase 1: Local Setup (Both Peers) ────────────────────────────────────────
 *  Step 01 │ Media Acquisition        │ getUserMedia() → camera + microphone      [Both]
 *  Step 02 │ RTCPeerConnection Init   │ new RTCPeerConnection({ iceServers })      [Both]
 *  Step 03 │ Add Local Tracks         │ pc.addTrack() for each media track         [Both]
 *  Step 04 │ Remote Track Handler     │ Attach pc.ontrack listener                 [Both]
 *  Step 05 │ ICE / STUN Handler Setup │ Attach onicecandidate + state handlers     [Both]
 *
 *  ── Phase 2: SDP Offer  [Initiator = I] ──────────────────────────────────────
 *  Step 06 │ Create Data Channel  [I] │ pc.createDataChannel('chat', {ordered:true})
 *  Step 07 │ Create SDP Offer     [I] │ pc.createOffer()
 *  Step 08 │ Set Local Desc.      [I] │ pc.setLocalDescription(offer)
 *  Step 09 │ Send SDP Offer       [I] │ WS → Signaling Server → Responder
 *                  ↓ Offer travels via Signaling Server ↓
 *
 *  ── Phase 3: SDP Answer  [Responder = R] ─────────────────────────────────────
 *  Step 06 │ DC Handler Setup     [R] │ Attach pc.ondatachannel before offer
 *  Step 10 │ Receive SDP Offer    [R] │ WS signal 'offer' received from Initiator
 *  Step 11 │ Set Remote Desc.     [R] │ pc.setRemoteDescription(offer)
 *  Step 12 │ Create SDP Answer    [R] │ pc.createAnswer()
 *  Step 13 │ Set Local Desc.      [R] │ pc.setLocalDescription(answer)
 *  Step 14 │ Send SDP Answer      [R] │ WS → Signaling Server → Initiator
 *                  ↓ Answer travels via Signaling Server ↓
 *
 *  ── Phase 4: Complete SDP Exchange  [Initiator] ───────────────────────────────
 *  Step 15 │ Receive SDP Answer   [I] │ WS signal 'answer' received from Responder
 *  Step 16 │ Set Remote Desc.     [I] │ pc.setRemoteDescription(answer) — SDP ✓
 *
 *  ── Phase 5: ICE Gathering & Exchange (Both, in parallel) ────────────────────
 *  Step 17 │ STUN Binding Request     │ Browser → STUN server (discover public IP) [Both]
 *  Step 18 │ STUN Binding Response    │ STUN server → Browser (srflx IP:port)      [Both]
 *  Step 19 │ ICE Candidate Gathered   │ onicecandidate fires with new candidate     [Both]
 *  Step 20 │ Send ICE Candidate       │ WS → Signaling Server → Peer               [Both]
 *  Step 21 │ Receive ICE Candidate    │ WS signal 'candidate' received from peer    [Both]
 *  Step 22 │ Add ICE Candidate        │ pc.addIceCandidate(candidate)               [Both]
 *  Step 23 │ ICE Connectivity Checks  │ STUN Binding Requests between peers (RFC 5245) [Both]
 *  Step 24 │ ICE Connected ✓          │ Valid network path found and nominated       [Both]
 *
 *  ── Phase 6: Secure Channel ──────────────────────────────────────────────────
 *  Step 25 │ DTLS Handshake           │ TLS-like key exchange → encryption keys set [Both]
 *  Step 26 │ SRTP Media Flowing ✓     │ Encrypted audio/video flowing peer-to-peer  [Both]
 *  Step 27 │ Data Channel Open ✓      │ SCTP channel ready over DTLS transport      [Both]
 *
 *  ── Phase 7: Final ───────────────────────────────────────────────────────────
 *  Step 28 │ FINAL ✓ WebRTC Complete  │ Connection established — media+data flowing [Both]
 *
 * ═════════════════════════════════════════════════════════════════════════════
 *
 * Quick debug guide — if a step is missing from the logs, the failure is
 * BETWEEN the last [PASS] step and the missing one.
 *
 *  Step 01 missing → getUserMedia denied / device busy
 *  Step 02 missing → RTCPeerConnection constructor failed (browser support?)
 *  Step 03 missing → No media tracks on the stream
 *  Step 07 missing → createOffer() failed (codec negotiation error)
 *  Step 09 missing → WebSocket not open / signaling server unreachable
 *  Step 11 missing → setRemoteDescription(offer) failed (SDP parse error)
 *  Step 16 missing → setRemoteDescription(answer) failed or answer never arrived
 *  Step 18 missing → STUN servers unreachable (check ICE_SERVERS config)
 *  Step 24 missing → ICE failed — NAT/firewall blocking UDP (consider TURN)
 *  Step 25 missing → DTLS negotiation failed (certificate mismatch?)
 *  Step 27 missing → Data channel never opened (SCTP blocked?)
 *  Step 28 missing → connectionState never reached 'connected'
 *
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ─── STUN / TURN ICE Server Config ───────────────────────────────────────────
// Google's free public STUN servers resolve the client's public IP:port.
// A TURN server would be added here for symmetric NAT traversal.
export const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
]

// ─── Diagnostic Logger ────────────────────────────────────────────────────────

/**
 * Emits a structured, colour-coded WebRTC diagnostic line to the console.
 *
 * Format: "WebRTC (logs) = <label> [STATUS] — <detail>"
 *
 * @param label  - Step label, e.g. "Step 03: Add Local Tracks"
 * @param detail - Optional extra info (counts, states, payloads)
 * @param status - 'PASS' | 'FAIL' | 'INFO' — defaults to 'INFO'
 */
export function wrtcLog(label: string, detail?: string, status: 'PASS' | 'FAIL' | 'INFO' = 'INFO'): void {
  const statusTag = `[${status}]`
  const detailStr = detail ? ` — ${detail}` : ''
  const msg = `WebRTC (logs) = ${label} ${statusTag}${detailStr}`
  // Use different console methods so DevTools colour-codes them automatically.
  if (status === 'FAIL') {
    console.error(msg)
  } else if (status === 'PASS') {
    console.log(`%c${msg}`, 'color: #22c55e; font-weight: bold')
  } else {
    console.log(msg)
  }
}

/**
 * Emits a WebRTC warning (non-fatal, but noteworthy).
 *
 * @param label  - Step label
 * @param detail - Optional extra info
 */
export function wrtcWarn(label: string, detail?: string): void {
  console.warn(`WebRTC (logs) = ${label} [WARN]${detail ? ` — ${detail}` : ''}`)
}

/**
 * Emits a WebRTC error.
 *
 * @param label  - Step label
 * @param detail - Optional extra info / error message
 */
export function wrtcError(label: string, detail?: string): void {
  console.error(`WebRTC (logs) = ${label} [FAIL]${detail ? ` — ${detail}` : ''}`)
}

// ─── Custom Error ──────────────────────────────────────────────────────────────

/**
 * Thrown when a `partner_left` event or a cancel action invalidates an
 * in-flight `startCall`. Callers should catch this to abort the call setup
 * without showing an error to the user.
 */
export class MatchSetupCancelledError extends Error {
  constructor() {
    super('Match setup cancelled')
    this.name = 'MatchSetupCancelledError'
  }
}

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * Union of all WebRTC signal payloads exchanged through the signaling server.
 *
 * - `offer`     : SDP Offer from the initiator peer
 * - `answer`    : SDP Answer from the responder peer
 * - `candidate` : ICE candidate from either peer
 */
export type WebRtcSignalPayload = {
  type: 'offer' | 'answer' | 'candidate'
  sdp?: RTCSessionDescriptionInit
  candidate?: RTCIceCandidateInit
}

/**
 * Runtime type-guard for `WebRtcSignalPayload`.
 * Rejects any payload whose `type` field is not one of the three valid values.
 */
export function isWebRtcSignalPayload(data: unknown): data is WebRtcSignalPayload {
  if (!data || typeof data !== 'object') return false
  const t = (data as { type?: unknown }).type
  return t === 'offer' || t === 'answer' || t === 'candidate'
}

// ─── Utility: Timeout Wrapper ─────────────────────────────────────────────────

/**
 * Races `promise` against a fixed-duration timer.
 * If the timer fires first, rejects with a descriptive `Error`.
 *
 * Used for async WebRTC operations (addIceCandidate, createOffer, etc.) to
 * prevent the call setup from hanging indefinitely when the network is slow
 * or a STUN server is unreachable.
 *
 * @param promise   - The async operation to guard
 * @param timeoutMs - Maximum allowed duration in milliseconds
 * @param label     - Human-readable label for the timeout error message
 */
export async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  const timeoutPromise = new Promise<T>((_resolve, reject) => {
    timeoutId = setTimeout(
      () => reject(new Error(`${label} timed out after ${timeoutMs}ms`)),
      timeoutMs,
    )
  })
  try {
    return await Promise.race([promise, timeoutPromise])
  } finally {
    if (timeoutId) clearTimeout(timeoutId)
  }
}

// ─── Step 01: Media Acquisition ───────────────────────────────────────────────

/**
 * Step 01 — Media Acquisition
 *
 * Requests camera + microphone access from the browser.
 * Ideal constraints: 720p @ 30 fps (downgraded by the browser if hardware
 * does not support the ideal values).
 *
 * Throws `DOMException` if the user denies permission or the device is busy.
 */
export function getCallUserMediaStream(): Promise<MediaStream> {
  wrtcLog('Step 01: Media Acquisition', 'Requesting camera + microphone (720p ideal, 30fps)')
  return navigator.mediaDevices
    .getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
      audio: true,
    })
    .then((stream) => {
      const videoTracks = stream.getVideoTracks()
      const audioTracks = stream.getAudioTracks()
      wrtcLog(
        'Step 01: Media Acquisition',
        `video tracks: ${videoTracks.length} (${videoTracks[0]?.label ?? 'none'}), audio tracks: ${audioTracks.length} (${audioTracks[0]?.label ?? 'none'})`,
        'PASS',
      )
      return stream
    })
    .catch((err: unknown) => {
      wrtcError('Step 01: Media Acquisition', err instanceof Error ? err.message : String(err))
      throw err
    })
}

// ─── Step 02: RTCPeerConnection Init ──────────────────────────────────────────

/**
 * Step 02 — RTCPeerConnection Initialization
 *
 * Creates a new `RTCPeerConnection` pre-configured with the project's STUN
 * servers. Both the initiator and the responder call this independently.
 *
 * The ICE servers listed in `ICE_SERVERS` are contacted during ICE gathering
 * to discover the client's public IP address (Step 17: STUN Binding Request).
 */
export function createCallPeerConnection(): RTCPeerConnection {
  wrtcLog(
    'Step 02: RTCPeerConnection Init',
    `iceServers: [${ICE_SERVERS.map((s) => (Array.isArray(s.urls) ? s.urls.join(', ') : s.urls)).join(' | ')}]`,
  )
  try {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS })
    wrtcLog('Step 02: RTCPeerConnection Init', `signalingState: ${pc.signalingState}`, 'PASS')
    return pc
  } catch (err) {
    wrtcError('Step 02: RTCPeerConnection Init', err instanceof Error ? err.message : String(err))
    throw err
  }
}

// ─── Media Track Management ───────────────────────────────────────────────────

/**
 * Stops all tracks in a MediaStream, turning off the camera/mic indicator.
 * Safe to call with `null` (logs a warning and returns).
 *
 * Logs each track individually (kind, label, readyState before/after) so
 * any failure to release hardware is immediately visible in the console.
 *
 * Call this whenever a stream is no longer needed to release the hardware
 * device as quickly as possible.
 */
export function stopMediaStreamTracks(stream: MediaStream | null): void {
  if (!stream) {
    wrtcWarn('Media Cleanup', 'stopMediaStreamTracks called with null — no stream to release (camera/mic may already be free)')
    return
  }
  const tracks = stream.getTracks()
  if (tracks.length === 0) {
    wrtcWarn('Media Cleanup', 'Stream has 0 tracks — nothing to stop (stream was already empty)')
    return
  }
  let videoStopped = 0
  let audioStopped = 0
  let errors = 0
  tracks.forEach((track) => {
    const before = track.readyState
    try {
      track.stop()
      wrtcLog(
        'Media Cleanup',
        `${track.kind} track stopped — label: "${track.label}", ${before} → ${track.readyState}`,
        'PASS',
      )
      if (track.kind === 'video') videoStopped++
      else audioStopped++
    } catch (err) {
      wrtcError(
        'Media Cleanup',
        `Failed to stop ${track.kind} track "${track.label}": ${err instanceof Error ? err.message : String(err)}`,
      )
      errors++
    }
  })
  if (errors > 0) {
    wrtcError('Media Cleanup', `Hardware release PARTIAL — video stopped: ${videoStopped}, audio stopped: ${audioStopped}, errors: ${errors}`)
  } else {
    wrtcLog('Media Cleanup', `Hardware fully released — video: ${videoStopped} track(s), audio: ${audioStopped} track(s)`, 'PASS')
  }
}

// ─── Picture-in-Picture ───────────────────────────────────────────────────────

/**
 * Exits Picture-in-Picture mode if any element is currently in PiP.
 *
 * Must be called before closing a `RTCPeerConnection`, because some browsers
 * keep the camera capture session alive until the PiP window is closed.
 */
export function exitPictureInPictureIfActive(): void {
  if (typeof document === 'undefined') return
  if (!document.pictureInPictureElement) return
  const p = document.exitPictureInPicture?.()
  if (p && typeof (p as Promise<void>).catch === 'function') {
    void (p as Promise<void>).catch(() => undefined)
  }
}

// ─── PeerConnection Teardown ──────────────────────────────────────────────────

/**
 * Gracefully closes an `RTCPeerConnection` and all associated sender tracks.
 *
 * Teardown order:
 *  1. Capture all sender track references BEFORE stopping transceivers.
 *     ⚠️  Critical: in modern Chrome, RTCRtpTransceiver.stop() clears
 *     sender.track to null. Capturing refs first prevents losing them.
 *  2. Stop transceivers (preferred — halts RTP flow on sender + receiver side).
 *     Fallback for older browsers: stop sender/receiver tracks directly.
 *  3. Explicitly stop the captured sender tracks (belt-and-suspenders — the
 *     transceiver stop does NOT stop the underlying MediaStreamTrack in all
 *     browser implementations).
 *  4. `pc.close()` — releases all ICE, DTLS, and SRTP resources.
 *
 * NOTE: This function stops *sender* tracks only. Always call
 * `stopMediaStreamTracks(localStream)` afterward to release all hardware
 * tracks (including any not added to the peer connection).
 *
 * All errors are silently swallowed because the connection may already be in
 * a closed/failed state when this is called.
 */
export function closePeerConnectionAndSenders(pc: RTCPeerConnection | null): void {
  if (!pc) return
  wrtcLog('PeerConnection Teardown', `connectionState: ${pc.connectionState}, signalingState: ${pc.signalingState}`)
  try {
    // ── Step 1: Capture sender track references BEFORE t.stop() clears them ──
    // In modern Chrome, RTCRtpTransceiver.stop() sets sender.track = null,
    // so the later "stop each sender" loop would find nothing to stop.
    // Capturing track refs here makes the explicit stop in Step 3 reliable.
    const capturedSenderTracks: MediaStreamTrack[] = []
    for (const s of pc.getSenders()) {
      if (s.track) capturedSenderTracks.push(s.track)
    }
    wrtcLog('PeerConnection Teardown', `Captured ${capturedSenderTracks.length} sender track(s) before transceiver shutdown`)

    // ── Step 2: Stop transceivers — halts RTP/RTCP flow ──────────────────────
    for (const t of pc.getTransceivers()) {
      if (typeof t.stop === 'function') {
        try { t.stop() } catch { /* ignore per-transceiver errors */ }
      } else {
        // Older browsers without transceiver.stop() — stop tracks directly.
        try {
          if (t.sender?.track) t.sender.track.stop()
          if (t.receiver?.track) t.receiver.track.stop()
        } catch { /* ignore */ }
      }
    }

    // ── Step 3: Explicitly stop captured sender tracks ────────────────────────
    // t.stop() in Step 2 may NOT stop the underlying MediaStreamTrack.
    // Stopping the captured refs here guarantees hardware release at the
    // RTCPeerConnection level (the caller should ALSO call stopMediaStreamTracks
    // on the full local stream as a final safety net).
    capturedSenderTracks.forEach((track) => {
      if (track.readyState === 'ended') return // already stopped
      try {
        track.stop()
        wrtcLog('PeerConnection Teardown', `Sender ${track.kind} track stopped — "${track.label}"`, 'PASS')
      } catch (err) {
        wrtcWarn('PeerConnection Teardown', `sender track.stop() failed: ${err instanceof Error ? err.message : String(err)}`)
      }
    })

    // ── Step 4: Close the RTCPeerConnection ───────────────────────────────────
    pc.close()
    wrtcLog(
      'PeerConnection Teardown',
      `RTCPeerConnection closed — ${capturedSenderTracks.length} sender track(s) stopped`,
      'PASS',
    )
  } catch (err) {
    wrtcWarn('PeerConnection Teardown', err instanceof Error ? err.message : String(err))
  }
}

// ─── Step 04: Remote Track Handler ───────────────────────────────────────────

/**
 * Step 04 — Remote Track Handler Setup
 *
 * Attaches `pc.ontrack` so that when the remote peer's media tracks arrive
 * (Step 26: SRTP Media Flowing), they are exposed through `onRemoteStream`.
 *
 * Also applies an optional jitter buffer target (150 ms) to smooth out
 * network jitter on the receiver side — not supported by all browsers.
 *
 * Called once immediately after Step 02 (createCallPeerConnection).
 */
export function attachRemoteTrackHandler(
  pc: RTCPeerConnection,
  onRemoteStream: (stream: MediaStream) => void,
): void {
  wrtcLog('Step 04: Remote Track Handler', 'Attaching pc.ontrack listener for incoming SRTP media streams')
  pc.ontrack = (e) => {
    // Apply jitter buffer hint to reduce audio/video stuttering caused by
    // variable network latency.
    try {
      if (e.receiver && 'jitterBufferTarget' in e.receiver) {
        // 150 ms is a reasonable target for 30 fps video over consumer internet.
        e.receiver.jitterBufferTarget = 150
      }
    } catch {
      /* Some browsers (e.g. Safari) do not support jitterBufferTarget */
    }
    const stream = e.streams[0]
    if (stream) {
      wrtcLog(
        'Step 26: SRTP Media',
        `Remote track arrived — kind: ${e.track.kind}, streamId: ${stream.id.slice(0, 8)}…`,
        'PASS',
      )
      onRemoteStream(stream)
    }
  }
}

// ─── Step 22: Add ICE Candidate ───────────────────────────────────────────────

/**
 * Step 22 — Add ICE Candidate (with timeout guard)
 *
 * Adds a single remote ICE candidate to `pc` after wrapping the async
 * operation with a timeout so a misbehaving STUN/TURN server cannot block
 * the call setup indefinitely.
 *
 * @param pc          - The local `RTCPeerConnection`
 * @param candidate   - The raw `RTCIceCandidateInit` received from the peer (Step 21)
 * @param timeoutMs   - Max wait (default 3 s)
 */
export async function addIceCandidateWithTimeout(
  pc: RTCPeerConnection,
  candidate: RTCIceCandidateInit,
  timeoutMs = 3000,
): Promise<void> {
  const typeHint = candidate.candidate?.split(' ')[7] ?? 'unknown'
  wrtcLog('Step 22: Add ICE Candidate', `type: ${typeHint}, foundation: ${candidate.candidate?.split(' ')[0] ?? '?'}`)
  try {
    await withTimeout(pc.addIceCandidate(new RTCIceCandidate(candidate)), timeoutMs, 'addIceCandidate')
    wrtcLog('Step 22: Add ICE Candidate', `Added successfully — type hint: ${typeHint}`, 'PASS')
  } catch (err) {
    wrtcError('Step 22: Add ICE Candidate', err instanceof Error ? err.message : String(err))
    throw err
  }
}

/**
 * Step 22 (drain) — Apply Pending ICE Candidates
 *
 * Drains the ICE candidate queue after `remoteDescription` has been set.
 *
 * ICE candidates received before `setRemoteDescription` completes cannot be
 * added to the peer connection because the browser needs the remote SDP to
 * validate them. They are stored in `queue` and applied here.
 *
 * Mutates `queue` by shifting each entry off the front.
 *
 * @param pc        - The local `RTCPeerConnection`
 * @param queue     - Mutable array of pending `RTCIceCandidateInit` objects
 * @param timeoutMs - Per-candidate timeout (default 3 s)
 */
export async function applyPendingIceCandidates(
  pc: RTCPeerConnection,
  queue: unknown[],
  timeoutMs = 3000,
): Promise<void> {
  if (!pc.remoteDescription || queue.length === 0) return
  wrtcLog('Step 22: Apply Pending Candidates', `Draining ${queue.length} queued ICE candidate(s)`)
  let applied = 0
  let failed = 0
  while (queue.length > 0) {
    const raw = queue.shift()
    try {
      await addIceCandidateWithTimeout(pc, raw as RTCIceCandidateInit, timeoutMs)
      applied++
    } catch (e) {
      failed++
      wrtcWarn('Step 22: Apply Pending Candidates', `addIceCandidate failed — ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  wrtcLog(
    'Step 22: Apply Pending Candidates',
    `Drain complete — applied: ${applied}, failed: ${failed}`,
    failed === 0 ? 'PASS' : 'INFO',
  )
}

// ─── Signal Processing ────────────────────────────────────────────────────────

/**
 * Dependencies injected into `applyWebRtcSignal` by the caller (`handleSignal`
 * in `CallPage.tsx`). This keeps the helper pure/testable while allowing it to
 * call back into React state / WebSocket without importing them directly.
 */
export type ApplyWebRtcSignalDeps = {
  /** Drains the ICE candidate queue once remoteDescription is set. */
  applyPendingCandidates: () => Promise<void>
  /**
   * Stores an ICE candidate for later when remoteDescription is not yet set.
   * Callers should enforce a max queue size (e.g. 200) to avoid memory leaks.
   */
  queueIceCandidate: (candidate: RTCIceCandidateInit) => void
  /** Sends the SDP Answer back to the initiator via the signaling server. */
  sendAnswer: (answer: RTCSessionDescriptionInit) => void
  /**
   * Ensures `pc.ondatachannel` is attached before processing an incoming offer
   * so that the responder can receive the initiator's data channel.
   */
  ensureIncomingDataChannelHandler: () => void
}

/**
 * Core signal dispatcher — applies a single WebRTC signal message to `pc`.
 *
 * Handles three signal types, mapping them to the consecutive step flow:
 *
 *  ┌─────────────┬──────────────────────────────────────────────────────────────┐
 *  │ 'offer'     │ Steps 10–14 [R]: setRemoteDesc → createAnswer →             │
 *  │             │ setLocalDesc → sendAnswer                                    │
 *  ├─────────────┼──────────────────────────────────────────────────────────────┤
 *  │ 'answer'    │ Steps 15–16 [I]: setRemoteDescription(answer)               │
 *  ├─────────────┼──────────────────────────────────────────────────────────────┤
 *  │ 'candidate' │ Steps 21–22 [Both]: addIceCandidate or queue if not ready   │
 *  └─────────────┴──────────────────────────────────────────────────────────────┘
 *
 * Guard: duplicate offers (same SDP as current remoteDescription) are silently
 * ignored to avoid spurious renegotiation cycles on slow networks.
 */
export async function applyWebRtcSignal(
  pc: RTCPeerConnection,
  data: WebRtcSignalPayload,
  deps: ApplyWebRtcSignalDeps,
): Promise<void> {
  if (data.type === 'offer') {
    // ── Responder: Steps 10–14 ───────────────────────────────────────────────
    wrtcLog('Step 10 [R]: Receive SDP Offer', `signalingState: ${pc.signalingState}`)

    if (pc.signalingState === 'stable') {
      const incoming = data.sdp as RTCSessionDescriptionInit

      // Deduplicate: if the incoming SDP matches what we already have, skip.
      if (
        pc.remoteDescription?.type === 'offer' &&
        typeof incoming?.sdp === 'string' &&
        pc.remoteDescription.sdp === incoming.sdp
      ) {
        wrtcWarn('Step 10 [R]: Receive SDP Offer', 'Duplicate offer received — ignoring (SDP unchanged)')
        return
      }

      // Ensure ondatachannel is registered BEFORE setting remote description
      // so the data channel event is not missed if the browser fires it
      // synchronously during setRemoteDescription.
      deps.ensureIncomingDataChannelHandler()

      // Step 11 [R] — Set Remote Description (Offer)
      wrtcLog('Step 11 [R]: Set Remote Description', 'Calling pc.setRemoteDescription(offer)…')
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp))
        wrtcLog('Step 11 [R]: Set Remote Description', `signalingState: ${pc.signalingState}`, 'PASS')
      } catch (err) {
        wrtcError('Step 11 [R]: Set Remote Description', err instanceof Error ? err.message : String(err))
        throw err
      }

      // Drain queued ICE candidates now that remoteDescription is set
      await deps.applyPendingCandidates()

      // Step 12 [R] — Create SDP Answer
      wrtcLog('Step 12 [R]: Create SDP Answer', 'Calling pc.createAnswer()…')
      let answer: RTCSessionDescriptionInit
      try {
        answer = await pc.createAnswer()
        wrtcLog('Step 12 [R]: Create SDP Answer', `SDP type: ${answer.type}, sdp length: ${answer.sdp?.length ?? 0} chars`, 'PASS')
      } catch (err) {
        wrtcError('Step 12 [R]: Create SDP Answer', err instanceof Error ? err.message : String(err))
        throw err
      }

      // Step 13 [R] — Set Local Description (Answer)
      wrtcLog('Step 13 [R]: Set Local Description', 'Calling pc.setLocalDescription(answer)…')
      try {
        await pc.setLocalDescription(answer)
        wrtcLog('Step 13 [R]: Set Local Description', `signalingState: ${pc.signalingState}`, 'PASS')
      } catch (err) {
        wrtcError('Step 13 [R]: Set Local Description', err instanceof Error ? err.message : String(err))
        throw err
      }

      // Step 14 [R] — Send SDP Answer
      wrtcLog('Step 14 [R]: Send SDP Answer', 'Sending SDP Answer via signaling server → Initiator')
      deps.sendAnswer(answer)
      wrtcLog('Step 14 [R]: Send SDP Answer', 'Answer dispatched to signaling server', 'PASS')
    } else {
      wrtcWarn(
        'Step 10 [R]: Receive SDP Offer',
        `Ignoring offer — unexpected signalingState: ${pc.signalingState}, remoteDescription: ${!!pc.remoteDescription}`,
      )
    }
  } else if (data.type === 'answer') {
    // ── Initiator: Steps 15–16 ───────────────────────────────────────────────
    wrtcLog('Step 15 [I]: Receive SDP Answer', `signalingState: ${pc.signalingState}`)

    if (pc.signalingState === 'have-local-offer' && !pc.remoteDescription) {
      // Step 16 [I] — Set Remote Description (Answer)
      wrtcLog('Step 16 [I]: Set Remote Description', 'Calling pc.setRemoteDescription(answer)…')
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp))
        wrtcLog(
          'Step 16 [I]: Set Remote Description',
          `signalingState: ${pc.signalingState} — SDP negotiation complete`,
          'PASS',
        )
      } catch (err) {
        wrtcError('Step 16 [I]: Set Remote Description', err instanceof Error ? err.message : String(err))
        throw err
      }

      // Drain any ICE candidates that arrived before the answer was processed
      await deps.applyPendingCandidates()
    } else {
      wrtcWarn(
        'Step 15 [I]: Receive SDP Answer',
        `Ignoring answer — signalingState: ${pc.signalingState}, remoteDescription: ${!!pc.remoteDescription}`,
      )
    }
  } else if (data.type === 'candidate') {
    // ── Step 21 — Receive Remote ICE Candidate ───────────────────────────────
    const candidateStr = (data.candidate as RTCIceCandidateInit | undefined)?.candidate ?? 'null (end-of-candidates)'
    wrtcLog('Step 21: Receive ICE Candidate', candidateStr.slice(0, 80))

    if (pc.remoteDescription) {
      // Remote description is set — we can add the candidate immediately (Step 22).
      try {
        await addIceCandidateWithTimeout(pc, data.candidate as RTCIceCandidateInit)
      } catch (e) {
        wrtcWarn('Step 21: Receive ICE Candidate', `addIceCandidate failed — ${e instanceof Error ? e.message : String(e)}`)
      }
    } else if (data.candidate) {
      // Remote description not yet set — queue for later (Step 22 drain).
      wrtcLog('Step 21: Receive ICE Candidate', 'Remote description not set yet — queuing candidate')
      deps.queueIceCandidate(data.candidate)
    }
  }
}

// ─── Network Stats ────────────────────────────────────────────────────────────

/**
 * Sums outbound and inbound RTP byte counts from a `RTCStatsReport`.
 *
 * Used to calculate upload / download bitrate for the UI bandwidth display.
 * Called on a polling interval (`getStats()` every 2 s typically).
 *
 * @param stats - Report returned by `pc.getStats()`
 * @returns Cumulative bytes sent and received across all RTP streams
 */
export function sumRtpBytesFromStats(stats: RTCStatsReport): { bytesSent: number; bytesReceived: number } {
  let bytesSent = 0
  let bytesReceived = 0
  stats.forEach((report) => {
    if (report.type === 'outbound-rtp') bytesSent += report.bytesSent ?? 0
    if (report.type === 'inbound-rtp') bytesReceived += report.bytesReceived ?? 0
  })
  return { bytesSent, bytesReceived }
}

// ─── Video Quality Encoding ───────────────────────────────────────────────────

/**
 * A video quality preset defining the target resolution, frame rate, and max
 * bitrate for a single encoding layer.
 */
export type VideoEncodingPreset = {
  height: number
  frameRate: number
  maxBitrate: number
}

/**
 * Applies resolution scaling and bitrate limits to the video `RTCRtpSender`
 * without requiring an SDP renegotiation.
 *
 * Uses `scaleResolutionDownBy` relative to the *actual* capture height so the
 * calculation stays correct even if the camera grabbed a different resolution
 * than the preset (e.g. device only supports 480p but we requested 720p).
 *
 * @param sender - The video `RTCRtpSender` from `pc.getSenders()`
 * @param preset - Target quality preset (height, frameRate, maxBitrate)
 */
export async function applyVideoSenderEncoding(sender: RTCRtpSender, preset: VideoEncodingPreset): Promise<void> {
  const params = sender.getParameters()
  if (!params.encodings || params.encodings.length === 0) params.encodings = [{}]

  // Calculate the scale factor relative to the actual hardware capture height,
  // not the requested ideal, to avoid over-scaling when the device is limited.
  const actualCaptureHeight = (sender.track as MediaStreamTrack | null)?.getSettings()?.height ?? 720
  const scaleBy = Math.max(1, actualCaptureHeight / preset.height)

  params.encodings[0].scaleResolutionDownBy = scaleBy
  params.encodings[0].maxBitrate = preset.maxBitrate
  params.encodings[0].maxFramerate = preset.frameRate

  wrtcLog(
    'Video Encoding',
    `target: ${preset.height}p @ ${preset.frameRate}fps, maxBitrate: ${preset.maxBitrate / 1000}kbps, scaleBy: ${scaleBy.toFixed(2)}x (captureHeight: ${actualCaptureHeight}px)`,
  )

  await sender.setParameters(params)
}
