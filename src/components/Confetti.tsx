import type { CSSProperties } from 'react'
import styles from './Confetti.module.css'

const COLOURS = ['highlight', 'mint', 'peach', 'on-primary', 'accent']

// Spread evenly with a little wobble, the same every time.
const PIECES = Array.from({ length: 36 }, (_, index) => ({
  angle: (index / 36) * 360 + ((index * 37) % 17),
  distance: 110 + ((index * 53) % 90),
  colour: COLOURS[index % COLOURS.length],
  delay: (index * 29) % 160,
  round: index % 3 === 0,
}))

/** A one-off burst from the middle of the ring when the daily goal is reached. */
export function Confetti() {
  return (
    <div className={styles.burst} aria-hidden="true">
      {PIECES.map((piece, index) => (
        <span
          key={index}
          className={piece.round ? styles.dot : styles.strip}
          style={
            {
              '--x': `${Math.cos((piece.angle * Math.PI) / 180) * piece.distance}px`,
              '--y': `${Math.sin((piece.angle * Math.PI) / 180) * piece.distance}px`,
              '--spin': `${piece.angle * 2}deg`,
              background: `var(--color-${piece.colour})`,
              animationDelay: `${piece.delay}ms`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
