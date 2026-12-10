import type { ReactNode } from 'react'
import styles from './ZoomScreen.module.css'

/** A screen that zooms out of whatever opened it, and back into it when closed. */
export function ZoomScreen({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={[styles.screen, className].join(' ')}>{children}</div>
}
