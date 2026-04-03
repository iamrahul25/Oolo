/**
 * WebRTC helpers for the 1:1 call flow: peer connection, ICE, signaling, and media encoding.
 */

export const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
]

/** Thrown when `partner_left` or cancel invalidates an in-flight `startCall`. */
export class MatchSetupCancelledError extends Error {
  constructor() {
    super('Match setup cancelled')
    this.name = 'MatchSetupCancelledError'
  }
}

export type WebRtcSignalPayload = {
  type: 'offer' | 'answer' | 'candidate'
  sdp?: RTCSessionDescriptionInit
  candidate?: RTCIceCandidateInit
}

export function isWebRtcSignalPayload(data: unknown): data is WebRtcSignalPayload {
  if (!data || typeof data !== 'object') return false
  const t = (data as { type?: unknown }).type
  return t === 'offer' || t === 'answer' || t === 'candidate'
}

export async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  const timeoutPromise = new Promise<T>((_resolve, reject) => {
    timeoutId = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs)
  })
  try {
    return await Promise.race([promise, timeoutPromise])
  } finally {
    if (timeoutId) clearTimeout(timeoutId)
  }
}

/** Same constraints as the original CallPage getUserMedia (720p ideal). */
export function getCallUserMediaStream(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    audio: true,
  })
}

export function createCallPeerConnection(): RTCPeerConnection {
  return new RTCPeerConnection({ iceServers: ICE_SERVERS })
}

export function stopMediaStreamTracks(stream: MediaStream | null): void {
  if (!stream) return
  stream.getTracks().forEach((track) => track.stop())
}

/**
 * Exit Picture-in-Picture if any element is in PiP — otherwise some browsers keep the capture
 * session active until the PiP window closes.
 */
export function exitPictureInPictureIfActive(): void {
  if (typeof document === 'undefined') return
  if (!document.pictureInPictureElement) return
  const p = document.exitPictureInPicture?.()
  if (p && typeof (p as Promise<void>).catch === 'function') {
    void (p as Promise<void>).catch(() => undefined)
  }
}

export function closePeerConnectionAndSenders(pc: RTCPeerConnection | null): void {
  if (!pc) return
  try {
    for (const t of pc.getTransceivers()) {
      if (typeof t.stop === 'function') {
        try {
          t.stop()
        } catch {
          /* ignore */
        }
      } else {
        try {
          if (t.sender?.track) t.sender.track.stop()
          if (t.receiver?.track) t.receiver.track.stop()
        } catch {
          /* ignore */
        }
      }
    }
    pc.getSenders().forEach((sender) => {
      if (sender.track) sender.track.stop()
    })
    pc.close()
  } catch {
    /* ignore */
  }
}

export function attachRemoteTrackHandler(
  pc: RTCPeerConnection,
  onRemoteStream: (stream: MediaStream) => void,
): void {
  pc.ontrack = (e) => {
    try {
      if (e.receiver && 'jitterBufferTarget' in e.receiver) {
        e.receiver.jitterBufferTarget = 150
      }
    } catch {
      /* Some browsers may not support jitterBufferTarget */
    }
    const stream = e.streams[0]
    if (stream) onRemoteStream(stream)
  }
}

export async function addIceCandidateWithTimeout(
  pc: RTCPeerConnection,
  candidate: RTCIceCandidateInit,
  timeoutMs = 3000,
): Promise<void> {
  await withTimeout(pc.addIceCandidate(new RTCIceCandidate(candidate)), timeoutMs, 'addIceCandidate')
}

/**
 * Applies queued ICE candidates after `remoteDescription` is set. Mutates `queue` by shifting.
 */
export async function applyPendingIceCandidates(
  pc: RTCPeerConnection,
  queue: unknown[],
  timeoutMs = 3000,
): Promise<void> {
  if (!pc.remoteDescription || queue.length === 0) return
  while (queue.length > 0) {
    const raw = queue.shift()
    try {
      await addIceCandidateWithTimeout(pc, raw as RTCIceCandidateInit, timeoutMs)
    } catch (e) {
      console.warn('addIceCandidate failed for pending candidate', e)
    }
  }
}

export type ApplyWebRtcSignalDeps = {
  applyPendingCandidates: () => Promise<void>
  /** Queue when remote description is not set yet; caller should enforce max queue size. */
  queueIceCandidate: (candidate: RTCIceCandidateInit) => void
  sendAnswer: (answer: RTCSessionDescriptionInit) => void
  ensureIncomingDataChannelHandler: () => void
}

export async function applyWebRtcSignal(
  pc: RTCPeerConnection,
  data: WebRtcSignalPayload,
  deps: ApplyWebRtcSignalDeps,
): Promise<void> {
  if (data.type === 'offer') {
    if (pc.signalingState === 'stable') {
      const incoming = data.sdp as RTCSessionDescriptionInit
      if (
        pc.remoteDescription?.type === 'offer' &&
        typeof incoming?.sdp === 'string' &&
        pc.remoteDescription.sdp === incoming.sdp
      ) {
        return
      }
      deps.ensureIncomingDataChannelHandler()
      await pc.setRemoteDescription(new RTCSessionDescription(data.sdp))
      await deps.applyPendingCandidates()
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      deps.sendAnswer(answer)
    } else {
      console.warn('Ignoring offer - signaling state:', pc.signalingState, 'remoteDescription:', !!pc.remoteDescription)
    }
  } else if (data.type === 'answer') {
    if (pc.signalingState === 'have-local-offer' && !pc.remoteDescription) {
      await pc.setRemoteDescription(new RTCSessionDescription(data.sdp))
      await deps.applyPendingCandidates()
    } else {
      console.warn('Ignoring answer - signaling state:', pc.signalingState, 'remoteDescription:', !!pc.remoteDescription)
    }
  } else if (data.type === 'candidate') {
    if (pc.remoteDescription) {
      try {
        await addIceCandidateWithTimeout(pc, data.candidate as RTCIceCandidateInit)
      } catch (e) {
        console.warn('addIceCandidate failed', e)
      }
    } else if (data.candidate) {
      deps.queueIceCandidate(data.candidate)
    }
  }
}

/** Sum outbound/inbound RTP bytes from getStats() for bitrate display. */
export function sumRtpBytesFromStats(stats: RTCStatsReport): { bytesSent: number; bytesReceived: number } {
  let bytesSent = 0
  let bytesReceived = 0
  stats.forEach((report) => {
    if (report.type === 'outbound-rtp') bytesSent += report.bytesSent ?? 0
    if (report.type === 'inbound-rtp') bytesReceived += report.bytesReceived ?? 0
  })
  return { bytesSent, bytesReceived }
}

export type VideoEncodingPreset = {
  height: number
  frameRate: number
  maxBitrate: number
}

/** Applies scale/maxBitrate to the video sender from a quality preset and live track settings. */
export async function applyVideoSenderEncoding(sender: RTCRtpSender, preset: VideoEncodingPreset): Promise<void> {
  const params = sender.getParameters()
  if (!params.encodings || params.encodings.length === 0) params.encodings = [{}]

  const actualCaptureHeight = (sender.track as MediaStreamTrack | null)?.getSettings()?.height ?? 720
  params.encodings[0].scaleResolutionDownBy = Math.max(1, actualCaptureHeight / preset.height)
  params.encodings[0].maxBitrate = preset.maxBitrate
  params.encodings[0].maxFramerate = preset.frameRate

  await sender.setParameters(params)
}
