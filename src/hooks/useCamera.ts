import { useEffect, useRef, useState, type RefObject } from 'react'
import { findBarcode } from '../lib/barcode.ts'

export type CameraState = 'starting' | 'live' | 'denied' | 'unavailable'

/** Starts the rear camera in `videoRef` and stops it when the screen closes. */
export function useCamera(videoRef: RefObject<HTMLVideoElement | null>): CameraState {
  const [state, setState] = useState<CameraState>('starting')

  useEffect(() => {
    let stream: MediaStream | null = null
    let cancelled = false

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setState('unavailable')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          // 1080p gives small barcodes enough pixels; phones fall back to what they support.
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        })
        // Keep refocusing as the packet moves closer, where the camera supports it (most phones).
        const [track] = stream.getVideoTracks()
        const focusModes = (track?.getCapabilities?.() as { focusMode?: string[] } | undefined)?.focusMode
        if (focusModes?.includes('continuous')) {
          track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] }).catch(() => {})
        }
        if (cancelled) return
        const video = videoRef.current
        if (!video) return
        video.srcObject = stream
        await video.play()
        if (!cancelled) setState('live')
      } catch (error) {
        if (cancelled) return
        const name = error instanceof DOMException ? error.name : ''
        setState(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable')
      }
    }

    start()
    return () => {
      cancelled = true
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [videoRef])

  return state
}

const SCAN_INTERVAL_MS = 200

/**
 * Looks for a barcode in the live camera feed several times a second and calls
 * `onBarcode` once when it finds one. Pause it with `enabled: false`.
 */
export function useLiveBarcode(
  videoRef: RefObject<HTMLVideoElement | null>,
  enabled: boolean,
  onBarcode: (code: string) => void,
) {
  const callback = useRef(onBarcode)
  useEffect(() => {
    callback.current = onBarcode
  }, [onBarcode])

  useEffect(() => {
    if (!enabled) return
    const canvas = document.createElement('canvas')
    let stopped = false
    let busy = false
    const timer = window.setInterval(async () => {
      const video = videoRef.current
      if (stopped || busy || !video || video.readyState < 2 || video.videoWidth === 0) return
      busy = true
      try {
        const code = await findBarcode(video, canvas)
        if (code && !stopped) {
          stopped = true
          callback.current(code)
        }
      } finally {
        busy = false
      }
    }, SCAN_INTERVAL_MS)
    return () => {
      stopped = true
      window.clearInterval(timer)
    }
  }, [videoRef, enabled])
}
