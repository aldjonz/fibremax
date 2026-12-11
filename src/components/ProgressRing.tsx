import { formatGrams } from '../lib/intake.ts'
import styles from './ProgressRing.module.css'

/**
 * The day's fibre as a ring that closes at the goal, like a step counter.
 * Going over the goal starts a second lap in orange. Sits on cobalt.
 */
export function ProgressRing({ grams, goal, size = 216 }: { grams: number; goal: number; size?: number }) {
  const stroke = Math.round(size * 0.092)
  const radius = (size - stroke) / 2
  const centre = size / 2
  const laps = Math.max(0, grams / goal)
  const arc = (portion: number, className: string) =>
    portion > 0 && (
      <circle
        className={className}
        cx={centre}
        cy={centre}
        r={radius}
        strokeWidth={stroke}
        pathLength={100}
        strokeDasharray={portion >= 1 ? undefined : `${portion * 100} 100`}
        transform={`rotate(-90 ${centre} ${centre})`}
      />
    )

  return (
    <div className={styles.ring} style={{ width: size, height: size }}>
      <svg role="img" aria-label={`${formatGrams(grams)} of ${goal} grams of fibre`} width={size} height={size}>
        <circle className={styles.track} cx={centre} cy={centre} r={radius} strokeWidth={stroke} />
        {arc(Math.min(1, laps), styles.value)}
        {arc(Math.min(1, laps - 1), styles.over)}
      </svg>
      <div className={styles.label} aria-hidden="true">
        <span className={styles.number}>
          {formatGrams(grams)}
          <span className={styles.unit}>g</span>
        </span>
        <span className={styles.goal}>of {goal} g fibre</span>
      </div>
    </div>
  )
}
