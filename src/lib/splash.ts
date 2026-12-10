import { useSyncExternalStore } from 'react'

/** view-transition-name shared by the splash logo and the main screen's logo. */
export const SPLASH_LOGO = 'splash-logo'

/** showing: splash up, main-screen logo hidden; arriving: logo in flight; done. */
type Phase = 'showing' | 'arriving' | 'done'

let phase: Phase = 'showing'
export const splashPhase = () => phase
const listeners = new Set<() => void>()
export function setSplashPhase(next: Phase) {
  phase = next
  listeners.forEach((listener) => listener())
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useSplashPhase = () => useSyncExternalStore(subscribe, () => phase)

