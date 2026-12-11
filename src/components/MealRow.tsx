import { Link, useViewTransitionState } from 'react-router'
import { timeOfDay } from '../lib/format.ts'
import { formatGrams } from '../lib/intake.ts'
import { ZOOM_NAME } from '../lib/transitions.ts'
import type { Meal } from '../lib/types.ts'
import styles from './MealRow.module.css'

/** One thing eaten: its foods, when, and the fibre in it. */
export function MealRow({ meal }: { meal: Meal }) {
  const to = `/meal/${meal.id}`
  const zooming = useViewTransitionState(to)
  return (
    <Link to={to} className={styles.row} viewTransition style={zooming ? { viewTransitionName: ZOOM_NAME } : undefined}>
      <span className={styles.text}>
        <span className={styles.name}>{meal.items.map((item) => item.foodName).join(', ')}</span>
        <span className={styles.meta}>{timeOfDay(meal.eatenAt)}</span>
      </span>
      <span className={styles.grams}>+{formatGrams(meal.fibreG)} g</span>
    </Link>
  )
}
