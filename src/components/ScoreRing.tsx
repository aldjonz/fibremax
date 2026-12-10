import { MAX_SCORE } from '../lib/scoring.ts'
import styles from './ScoreRing.module.css'

interface ScoreRingProps {
  score: number
  size?: number
  caption?: string
}

/** Circular progress ring with the Fibremax score in the middle. */
export function ScoreRing({ score, size = 128, caption = 'Fibremax' }: ScoreRingProps) {
  const stroke = Math.round(size * 0.094)
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const filled = (Math.max(0, Math.min(score, MAX_SCORE)) / MAX_SCORE) * circumference
  const centre = size / 2

  return (
    <div className={styles.ring} style={{ width: size, height: size }}>
      <svg role="img" aria-label={`Fibremax score ${score} out of ${MAX_SCORE}`} width={size} height={size}>
        <circle className={styles.track} cx={centre} cy={centre} r={radius} strokeWidth={stroke} />
        <circle
          className={styles.value}
          cx={centre}
          cy={centre}
          r={radius}
          strokeWidth={stroke}
          strokeDasharray={`${filled} ${circumference}`}
          transform={`rotate(-90 ${centre} ${centre})`}
        />
      </svg>
      <div className={styles.label} aria-hidden="true">
        <span className={styles.number} style={{ fontSize: Math.round(size * 0.31) }}>
          {score}
        </span>
        <span className={styles.caption}>{caption}</span>
      </div>
    </div>
  )
}
