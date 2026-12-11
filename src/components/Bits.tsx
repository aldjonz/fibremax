import { useCallback, useEffect, useId, useRef, useState, type InputHTMLAttributes, type PointerEvent, type ReactNode } from 'react'
import { useVisibleArea } from '../hooks/useVisibleArea.ts'
import styles from './Bits.module.css'

/** Plain surface card. */
export function Surface({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={[styles.surface, className].join(' ')}>{children}</div>
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string
  hint?: string
}

/** Labelled text input. */
export function TextField({ label, hint, ...input }: TextFieldProps) {
  const id = useId()
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <input id={id} className={styles.input} aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
      {hint && (
        <span id={`${id}-hint`} className={styles.hint}>
          {hint}
        </span>
      )}
    </div>
  )
}

interface NoticeProps {
  title: string
  children: ReactNode
  actions?: ReactNode
  tone?: 'info' | 'danger'
}

/** Raised cream card used over the camera for "no match" and errors. */
export function Notice({ title, children, actions, tone = 'info' }: NoticeProps) {
  return (
    <div role="alert" className={[styles.notice, tone === 'danger' ? styles.danger : ''].join(' ')}>
      <div className={styles.noticeText}>
        <span className={styles.noticeTitle}>{title}</span>
        <span className={styles.noticeBody}>{children}</span>
      </div>
      {actions && <div className={styles.noticeActions}>{actions}</div>}
    </div>
  )
}

interface SheetProps {
  title: string
  onClose: () => void
  /** Pass a function to get the animated close, e.g. for a Done button. */
  headerAction?: ReactNode | ((close: () => void) => ReactNode)
  /** Fixed height, so the sheet doesn't grow and shrink as its content changes. */
  fixedHeight?: boolean
  children: ReactNode
}

/** Sheet close animation length; matches .closing in Bits.module.css. */
const SHEET_CLOSE_MS = 240

/**
 * Bottom sheet over the current screen. Slides up when it opens (focusing its first text field)
 * and down when it closes;
 * Escape, a tap outside, or dragging the top part down closes it.
 */
export function Sheet({ title, onClose, headerAction, fixedHeight = false, children }: SheetProps) {
  const titleId = useId()
  const scrimRef = useRef<HTMLDivElement>(null)
  const ref = useRef<HTMLDivElement>(null)
  useVisibleArea(scrimRef)
  const [closing, setClosing] = useState(false)

  const close = useCallback(() => {
    if (closing) return
    setClosing(true)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(onClose, reduced ? 0 : SHEET_CLOSE_MS)
  }, [closing, onClose])

  // Focus the sheet's text field without letting the browser scroll it into view:
  // while the sheet is still sliding up from below, that scroll would yank the screen.
  // (useVisibleArea is what keeps it clear of the keyboard.)
  useEffect(() => {
    ref.current?.querySelector('input')?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    const node = ref.current
    node?.addEventListener('keydown', onKey)
    return () => node?.removeEventListener('keydown', onKey)
  }, [close])

  // Drag the handle and title area down to close.
  const drag = useRef<{ y: number; dy: number; t: number; dragging: boolean } | null>(null)
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Buttons in the header keep their clicks; anywhere else starts a possible drag.
    if ((event.target as Element).closest('button, a')) return
    // Keep getting moves even when a mouse leaves the header (touch does this by itself).
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { y: event.clientY, dy: 0, t: performance.now(), dragging: false }
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current
    const sheet = ref.current
    if (!state || !sheet) return
    state.dy = event.clientY - state.y
    if (!state.dragging && state.dy > 6) {
      state.dragging = true
      sheet.style.transition = 'none'
    }
    if (state.dragging) sheet.style.transform = `translateY(${Math.max(0, state.dy)}px)`
  }
  const onPointerUp = () => {
    const state = drag.current
    const sheet = ref.current
    drag.current = null
    if (!state?.dragging || !sheet) return
    sheet.style.transition = ''
    const fast = state.dy / Math.max(1, performance.now() - state.t) > 0.5
    if (state.dy > 100 || fast) {
      close() // .closing slides it the rest of the way from here
    } else {
      sheet.style.transform = ''
    }
  }

  return (
    <div ref={scrimRef} className={[styles.scrim, closing ? styles.closing : ''].join(' ')} onClick={close}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={[styles.sheet, fixedHeight ? styles.sheetFixed : ''].join(' ')}
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className={styles.sheetTop}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <span className={styles.handle} aria-hidden="true" />
          <div className={styles.sheetHeader}>
            <h2 id={titleId} className={styles.sheetTitle}>
              {title}
            </h2>
            {typeof headerAction === 'function' ? headerAction(close) : headerAction}
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Small status pill, e.g. "Checking your photo…". */
export function StatusPill({ children, tone = 'camera' }: { children: ReactNode; tone?: 'camera' | 'light' }) {
  return (
    <span role="status" className={[styles.status, styles[`status-${tone}`]].join(' ')}>
      <span className={styles.dot} aria-hidden="true" />
      {children}
    </span>
  )
}
