import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { findBarcode } from '../lib/barcode.ts'

export type CameraState = 'starting' | 'live' | 'denied' | 'unavailable'

/**
 * Who's refusing, when the state is 'denied'.
 * ask: nobody for good; trying again will ask. site: this website is blocked in the browser.
 * phone: the website is allowed, but the phone won't give the browser the camera.
 */
export type CameraRefusal = 'ask' | 'site' | 'phone'

export interface Camera {
  state: CameraState
  refusal: CameraRefusal
  /** Try again because someone tapped a button. May show the permission prompt. Null if this browser has no camera. */
  retry: (() => void) | null
}

/** A refusal this quick can't have been a person tapping "Block": the browser answered for them. */
const ANSWERED_FOR_THEM_MS = 500

const canUseCamera = () => Boolean(navigator.mediaDevices?.getUserMedia)
const stop = (stream: MediaStream | null) => stream?.getTracks().forEach((track) => track.stop())

async function cameraPermission(): Promise<PermissionStatus | null> {
  try {
    return await navigator.permissions.query({ name: 'camera' as PermissionName })
  } catch {
    return null // not every browser will say
  }
}

/**
 * Starts the rear camera in `videoRef` and stops it when the screen closes.
 *
 * A refusal is never final. Permission can arrive later by several routes (the browser's site
 * settings, the phone's settings, a second prompt), so it starts again whenever it's granted,
 * or when someone comes back to the page, as well as when they ask.
 */
export function useCamera(videoRef: RefObject<HTMLVideoElement | null>): Camera {
  const [state, setState] = useState<CameraState>(() => (canUseCamera() ? 'starting' : 'unavailable'))
  const [refusal, setRefusal] = useState<CameraRefusal>('ask')
  const retry = useRef(() => {})

  useEffect(() => {
    if (!canUseCamera()) return
    let closed = false
    let stream: MediaStream | null = null
    let asking = 0

    /** Resolves true if the browser refused without asking. */
    async function start(): Promise<boolean> {
      const began = performance.now()
      let next: MediaStream
      asking += 1
      try {
        next = await navigator.mediaDevices.getUserMedia({
          audio: false,
          // 1080p gives small barcodes enough pixels; phones fall back to what they support.
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        })
      } catch (error) {
        const name = error instanceof DOMException ? error.name : ''
        const refused = name === 'NotAllowedError' || name === 'SecurityError'
        const unasked = refused && performance.now() - began < ANSWERED_FOR_THEM_MS
        if (refused) await readRefusal()
        if (!closed && !stream) setState(refused ? 'denied' : 'unavailable')
        return unasked
      } finally {
        asking -= 1
      }

      // Too late: the screen has closed, or another attempt got there first. Leaving it running
      // would keep the camera busy, and the next attempt would fail.
      if (closed || stream) {
        stop(next)
        return false
      }
      stream = next
      const [track] = next.getVideoTracks()
      // The phone can take the camera back, e.g. for its own camera app.
      track?.addEventListener('ended', () => {
        if (closed || stream !== next) return
        stream = null
        setState('unavailable')
        recheck()
      })
      // Keep refocusing as the packet moves closer, where the camera supports it (most phones).
      const focusModes = (track?.getCapabilities?.() as { focusMode?: string[] } | undefined)?.focusMode
      if (focusModes?.includes('continuous')) {
        track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] }).catch(() => {})
      }
      const video = videoRef.current
      if (!video) return false
      video.srcObject = next
      try {
        await video.play()
        if (!closed) setState('live')
      } catch {
        // We have the camera but may not play it without a tap (e.g. some battery savers).
        if (closed || stream !== next) return false
        stop(next)
        stream = null
        setRefusal('ask')
        setState('denied')
      }
      return false
    }

    async function readRefusal() {
      const permission = (await cameraPermission())?.state
      if (!closed) setRefusal(permission === 'denied' ? 'site' : permission === 'granted' ? 'phone' : 'ask')
    }

    /** Tries again, but only if that can't interrupt anyone. */
    async function recheck() {
      const permission = await cameraPermission()
      if (closed || stream || asking > 0 || document.hidden) return
      // Only once it's granted: otherwise this could throw up a prompt nobody asked for.
      if (permission?.state === 'granted') start()
      else readRefusal()
    }

    retry.current = async () => {
      if (stream) return
      setState('starting')
      const unasked = await start()
      // Some browsers (iPhones especially) remember a refusal until the page reloads.
      if (unasked && !closed) window.location.reload()
    }

    start()

    let permission: PermissionStatus | null = null
    cameraPermission().then((status) => {
      if (closed) return
      permission = status
      permission?.addEventListener('change', recheck)
    })
    document.addEventListener('visibilitychange', recheck)
    window.addEventListener('pageshow', recheck)
    return () => {
      closed = true
      stop(stream)
      permission?.removeEventListener('change', recheck)
      document.removeEventListener('visibilitychange', recheck)
      window.removeEventListener('pageshow', recheck)
    }
  }, [videoRef])

  const onRetry = useCallback(() => retry.current(), [])
  return {
    state,
    refusal,
    retry: canUseCamera() ? onRetry : null,
  }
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
