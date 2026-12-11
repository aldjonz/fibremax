import { Link, useLocation, useViewTransitionState } from 'react-router'
import { ZOOM_NAME } from '../lib/transitions.ts'
import { Icon } from './Icon.tsx'
import styles from './ScanButton.module.css'

/** Fixed bottom-right button that opens the scanner. */
export function ScanButton({ to = '/scan' }: { to?: string }) {
  // The camera grows out of this button and shrinks back into it.
  const { pathname } = useLocation()
  const zooming = useViewTransitionState(to)
  return (
    <Link
      to={to}
      state={{ from: pathname }}
      className={styles.button}
      viewTransition
      style={zooming ? { viewTransitionName: ZOOM_NAME } : undefined}
    >
      <Icon name="camera" size={22} />
      Scan
    </Link>
  )
}
