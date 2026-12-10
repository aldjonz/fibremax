import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { prefersReducedMotion, setZoomDirection, supportsViewTransitions } from '../lib/transitions.ts'
import { setSplashPhase, splashPhase, SPLASH_LOGO, useSplashPhase } from '../lib/splash.ts'
import { BrandMark } from './Logo.tsx'
import styles from './Splash.module.css'

/** How long the splash stays before the logo flies to its place. */
const SPLASH_MS = 1600

/**
 * App-style launch screen, shown once per page load. When it closes, the logo flies
 * into its place on the main screen (or the splash simply fades on other screens).
 */
export function Splash() {
  const current = useSplashPhase()
  const [fading, setFading] = useState(false)

  useEffect(() => {
    if (splashPhase() !== 'showing') return
    const timer = window.setTimeout(() => {
      if (supportsViewTransitions() && !prefersReducedMotion()) {
        setZoomDirection('splash')
        const transition = document.startViewTransition(() => flushSync(() => setSplashPhase('arriving')))
        transition.finished.finally(() => setSplashPhase('done'))
      } else {
        setFading(true)
        window.setTimeout(() => setSplashPhase('done'), 400)
      }
    }, SPLASH_MS)
    return () => window.clearTimeout(timer)
  }, [])

  if (current !== 'showing') return null
  return (
    <div className={[styles.splash, fading ? styles.fading : ''].join(' ')} aria-hidden="true">
      <BrandMark className={styles.mark} sizes="(min-width: 600px) 240px, 60vw" style={{ viewTransitionName: SPLASH_LOGO }} />
    </div>
  )
}
