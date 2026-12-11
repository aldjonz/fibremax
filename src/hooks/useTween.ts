import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../lib/transitions.ts'

/**
 * Counts smoothly to `target` from wherever it is now, starting at `start`.
 * While `paused` it waits, e.g. until the splash screen clears.
 */
export function useTween(target: number, start = 0, { ms = 1000, delay = 0, paused = false } = {}): number {
  const [shown, setShown] = useState(start)
  const current = useRef(start)

  useEffect(() => {
    if (paused || current.current === target) return
    const set = (value: number) => {
      current.current = value
      setShown(value)
    }
    const from = current.current
    const skip = prefersReducedMotion()
    let frame = 0
    let began: number | null = null
    const tick = (now: number) => {
      began ??= now
      const progress = Math.min(1, (now - began) / ms)
      set(progress === 1 ? target : from + (target - from) * (1 - (1 - progress) ** 3))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    const starter = window.setTimeout(
      () => {
        if (skip) set(target)
        else frame = requestAnimationFrame(tick)
      },
      skip ? 0 : delay,
    )
    // Background tabs don't get animation frames; make sure the number still arrives.
    const settle = window.setTimeout(() => set(target), delay + ms + 150)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(starter)
      window.clearTimeout(settle)
    }
  }, [target, ms, delay, paused])

  return shown
}
