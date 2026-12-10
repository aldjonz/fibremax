import { bandShortLabel } from '../lib/scoring.ts'
import { formatNumber } from '../lib/format.ts'
import type { Band, Stats } from '../lib/types.ts'
import styles from './LifetimeCard.module.css'

const bands: Band[] = ['high', 'source', 'low']

interface LifetimeCardProps {
  stats: Stats
  /** "compact" (peach) or "full" (cobalt with band breakdown, used on the main screen). */
  variant?: 'compact' | 'full'
}

/** The Fibremax score: the average score of everyone's scans, out of 100. */
export function LifetimeCard({ stats, variant = 'compact' }: LifetimeCardProps) {
  const scansText = `${formatNumber(stats.scanCount)} ${stats.scanCount === 1 ? 'scan' : 'scans'}`
  const hasScans = stats.scanCount > 0
  return (
    <section className={[styles.card, styles[variant]].join(' ')} aria-label="Your Fibremax score">
      <div className={styles.top}>
        <div className={styles.total}>
          <span className={styles.eyebrow}>Your Fibremax score</span>
          <span className={styles.number}>
            {hasScans ? stats.averageScore : '–'}
            <span className={styles.outOf}>/100</span>
          </span>
        </div>
        <span className={styles.count}>
          {hasScans ? 'Average of' : 'No scans yet'}
          {hasScans && (
            <>
              <br />
              {scansText}
            </>
          )}
        </span>
      </div>
      {variant === 'full' && stats.scanCount > 0 && (
        <>
          <div className={styles.bar} aria-hidden="true">
            {bands.map((band) =>
              stats.byBand[band] > 0 ? (
                <span key={band} className={styles[`seg-${band}`]} style={{ flexGrow: stats.byBand[band] }} />
              ) : null,
            )}
          </div>
          <ul className={styles.legend}>
            {bands.map((band) => (
              <li key={band}>
                <span className={[styles.swatch, styles[`seg-${band}`]].join(' ')} aria-hidden="true" />
                {bandShortLabel[band]} {stats.byBand[band]}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
