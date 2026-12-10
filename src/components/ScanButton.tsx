import { Link, useViewTransitionState } from 'react-router'
import { ZOOM_NAME } from '../lib/transitions.ts'
import { Icon } from './Icon.tsx'
import styles from './ScanButton.module.css'

/** Fixed bottom-right button that opens the scanner. */
export function ScanButton() {
  // The camera grows out of this button and shrinks back into it.
  const zooming = useViewTransitionState('/scan')
  return (
    <Link to="/scan" className={styles.button} viewTransition style={zooming ? { viewTransitionName: ZOOM_NAME } : undefined}>
      <Icon name="camera" size={22} />
      Scan
    </Link>
  )
}
