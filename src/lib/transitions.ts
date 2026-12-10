/**
 * Screen transitions, modelled on react-native-screen-transitions' "zoom":
 * a screen grows out of whatever opened it (a scan row, the Scan button) and shrinks back into it.
 *
 * Built on the browser's View Transitions API through React Router's `viewTransition` option.
 * The element that opened a screen and the screen itself share the view-transition-name
 * ZOOM_NAME, so the browser morphs one into the other. Browsers without the API just switch screens.
 */
export const ZOOM_NAME = 'zoom-screen'

export type ZoomDirection = 'open' | 'close' | 'splash'

/** Tells the CSS which way the next transition goes (index.css styles html[data-zoom=…]). */
export function setZoomDirection(direction: ZoomDirection) {
  document.documentElement.dataset.zoom = direction
}

/** Opening any screen zooms in; going back to the main screen zooms out. */
export function directionForPath(pathname: string): ZoomDirection {
  return pathname === '/' ? 'close' : 'open'
}

export const supportsViewTransitions = () => typeof document !== 'undefined' && 'startViewTransition' in document

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
