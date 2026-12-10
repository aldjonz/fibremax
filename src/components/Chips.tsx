import type { Band, Evidence } from '../lib/types.ts'
import { bandLabel } from '../lib/scoring.ts'
import styles from './Chips.module.css'

/** Pill showing a fibre band ("High fibre") or a score in that band's colour. */
export function BandChip({ band, score }: { band: Band; score?: number }) {
  const isScore = score !== undefined
  return (
    <span
      className={[styles.chip, styles[`band-${band}`], isScore ? styles.score : ''].join(' ')}
      aria-label={isScore ? `Score ${score}, ${bandLabel[band]}` : undefined}
    >
      {isScore ? score : bandLabel[band]}
    </span>
  )
}

const evidenceLabel: Record<Evidence, string> = {
  strong: 'Strong',
  moderate: 'Moderate',
  emerging: 'Emerging',
}

/** Square-ish tag for how strong the research evidence is. */
export function EvidenceBadge({ level }: { level: Evidence }) {
  return (
    <span className={[styles.evidence, styles[`evidence-${level}`]].join(' ')}>
      <span className="visually-hidden">Evidence: </span>
      {evidenceLabel[level]}
    </span>
  )
}
