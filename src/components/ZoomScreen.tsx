import type { ReactNode } from 'react'
import styles from './ZoomScreen.module.css'

interface Props {
  children: ReactNode
  className?: string
  /** True while one of its rows is the one zooming: only one thing may carry the zoom's name. */
  background?: boolean
}

/** A screen that zooms out of whatever opened it, and back into it when closed. */
export function ZoomScreen({ children, className = '', background = false }: Props) {
  return (
    <div className={[styles.screen, className].join(' ')} style={background ? { viewTransitionName: 'none' } : undefined}>
      {children}
    </div>
  )
}
