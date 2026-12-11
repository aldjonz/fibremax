import type { CSSProperties } from 'react'
import { Link, useViewTransitionState } from 'react-router'
import { formatGrams } from '../lib/intake.ts'
import { bandFor } from '../lib/scoring.ts'
import { ZOOM_NAME } from '../lib/transitions.ts'
import type { MealItem } from '../lib/types.ts'
import { FibreBadge } from './FibreBadge.tsx'
import { Icon } from './Icon.tsx'
import styles from './IngredientRow.module.css'

// Spread evenly with a little wobble, the same every time.
const SPARKS = Array.from({ length: 14 }, (_, index) => {
  const angle = ((index / 14) * 360 + ((index * 37) % 19)) * (Math.PI / 180)
  const distance = 42 + ((index * 23) % 34)
  return {
    x: `${Math.round(Math.cos(angle) * distance)}px`,
    y: `${Math.round(Math.sin(angle) * distance)}px`,
    colour: ['primary', 'accent', 'highlight', 'mint'][index % 4],
  }
})

interface Props {
  item: MealItem
  to: string
  /** When this row's highlight starts, in ms. Null shows it already lit, with no animation. */
  delay: number | null
}

/** One food in a meal, opening its studies. High and good fibre foods light up; the rest stay plain. */
export function IngredientRow({ item, to, delay }: Props) {
  const zooming = useViewTransitionState(to)
  const band = bandFor(item.fibrePer100g)
  const style = {
    '--delay': `${delay ?? 0}ms`,
    ...(zooming && { viewTransitionName: ZOOM_NAME }),
  } as CSSProperties

  return (
    <li className={[styles.item, styles[band], delay === null ? '' : styles.animated].join(' ')}>
      <Link to={to} className={styles.row} viewTransition style={style}>
        <span className={styles.text}>
          <span className={styles.name}>{item.foodName}</span>
          {band !== 'low' && (
            <span className={styles.badge}>
              <FibreBadge band={band} />
              {band === 'high' && delay !== null && (
                <span className={styles.sparks} aria-hidden="true">
                  {SPARKS.map((spark, index) => (
                    <span
                      key={index}
                      style={{ '--x': spark.x, '--y': spark.y, background: `var(--color-${spark.colour})` } as CSSProperties}
                    />
                  ))}
                </span>
              )}
            </span>
          )}
          <span className={styles.meta}>
            {item.grams} g portion, {formatGrams(item.fibrePer100g)} g fibre per&nbsp;100&nbsp;g
          </span>
        </span>
        <span className={styles.grams}>{formatGrams(item.fibreG)} g</span>
        <span className={styles.chevron}>
          <Icon name="chevron" size={16} />
        </span>
      </Link>
    </li>
  )
}
