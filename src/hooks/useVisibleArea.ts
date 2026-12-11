import { useLayoutEffect, type RefObject } from 'react'

/** Anything this tall at the bottom of the screen is a keyboard, not a browser toolbar. */
const KEYBOARD_MIN_PX = 100

/**
 * Keeps a full-screen overlay's contents above the on-screen keyboard, by padding the overlay
 * down to the part of the screen that's really visible.
 *
 * Phones disagree about the keyboard: some shrink the page, some (all iPhones) slide the keyboard
 * over it, and not all of them say so at once. Measuring the visible area works for all of them.
 */
export function useVisibleArea(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const overlay = ref.current
    const visible = window.visualViewport
    if (!overlay || !visible) return

    const fit = () => {
      // Pinch-zoomed in: the visible area is a detail of the page, not what's left by a keyboard.
      if (visible.scale > 1.05) return
      const box = overlay.getBoundingClientRect()
      const below = Math.max(0, Math.round(box.bottom - visible.offsetTop - visible.height))
      const above = Math.max(0, Math.round(visible.offsetTop - box.top))
      overlay.style.paddingTop = `${above}px`
      overlay.style.paddingBottom = `${below}px`
      overlay.toggleAttribute('data-keyboard', below > KEYBOARD_MIN_PX)
    }

    // Some browsers report the first keyboard late, or not at all, so look again while it slides up.
    let timers: number[] = []
    const fitSoon = () => {
      timers.forEach(window.clearTimeout)
      timers = [0, 150, 300, 500, 800, 1200, 2000].map((ms) => window.setTimeout(fit, ms))
    }

    // The overlay may open with the keyboard already on its way.
    fit()
    fitSoon()
    visible.addEventListener('resize', fit)
    visible.addEventListener('scroll', fit)
    window.addEventListener('resize', fit)
    overlay.addEventListener('focusin', fitSoon)
    overlay.addEventListener('focusout', fitSoon)
    return () => {
      timers.forEach(window.clearTimeout)
      visible.removeEventListener('resize', fit)
      visible.removeEventListener('scroll', fit)
      window.removeEventListener('resize', fit)
      overlay.removeEventListener('focusin', fitSoon)
      overlay.removeEventListener('focusout', fitSoon)
    }
  }, [ref])
}
