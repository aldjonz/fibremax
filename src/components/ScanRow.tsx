import { Link, useViewTransitionState } from 'react-router'
import { bandShortLabel } from '../lib/scoring.ts'
import { timeAgo } from '../lib/format.ts'
import { ZOOM_NAME } from '../lib/transitions.ts'
import type { Scan } from '../lib/types.ts'
import { BandChip } from './Chips.tsx'
import styles from './ScanRow.module.css'

const methodLabel = { photo: 'Photo', barcode: 'Barcode', typed: 'Typed' } as const

/** One past scan: food, how it was scanned, when, and its score. */
export function ScanRow({ scan, showBand = false }: { scan: Scan; showBand?: boolean }) {
  const to = `/result/${scan.id}`
  // While its result screen opens or closes, this row is the card it grows from and shrinks into.
  const zooming = useViewTransitionState(to)
  return (
    <Link to={to} className={styles.row} viewTransition style={zooming ? { viewTransitionName: ZOOM_NAME } : undefined}>
      <span className={styles.text}>
        <span className={styles.name}>{scan.foodName}</span>
        <span className={styles.meta}>
          {methodLabel[scan.method]} · {timeAgo(scan.createdAt)}
        </span>
      </span>
      <span className={styles.end}>
        {showBand && <span className={styles.band}>{bandShortLabel[scan.band]}</span>}
        <BandChip band={scan.band} score={scan.score} />
      </span>
    </Link>
  )
}
