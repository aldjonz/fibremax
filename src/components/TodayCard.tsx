import { useViewTransitionState } from 'react-router'
import { useTween } from '../hooks/useTween.ts'
import { DAILY_GOAL_G, formatGrams, metGoal } from '../lib/intake.ts'
import { ZOOM_NAME } from '../lib/transitions.ts'
import { Confetti } from './Confetti.tsx'
import { ProgressRing } from './ProgressRing.tsx'
import styles from './TodayCard.module.css'

interface TodayCardProps {
  /** "Today", or the day being looked back at. */
  title: string
  grams: number
  isToday: boolean
  /** Grams logged a moment ago: the ring fills from before it to after. */
  justAdded?: number
  /** Hold the ring still, e.g. while the splash is up. */
  paused?: boolean
  streak: number
  average: number
  best: number
}

function statusText(grams: number, isToday: boolean): string {
  const left = DAILY_GOAL_G - grams
  if (metGoal(grams)) {
    const over = formatGrams(Math.max(0, -left))
    return over === '0' ? 'Goal reached' : `Goal reached, ${over} g over`
  }
  if (!isToday) return grams > 0 ? `${formatGrams(left)} g short of the goal` : 'Nothing logged'
  return grams > 0 ? `${formatGrams(left)} g to go` : 'Scan your first food of the day'
}

/** The day's fibre ring, with streak, average and best day underneath. */
export function TodayCard({ title, grams, isToday, justAdded = 0, paused = false, streak, average, best }: TodayCardProps) {
  // The review screen shrinks into this card when a meal is logged, then the ring fills.
  const zooming = useViewTransitionState('/log')
  const before = Math.max(0, grams - justAdded)
  const shown = useTween(grams, justAdded > 0 ? before : 0, { paused, delay: justAdded > 0 ? 500 : 0 })
  const celebrating = justAdded > 0 && isToday && !metGoal(before) && metGoal(grams) && metGoal(shown)

  return (
    <section
      className={styles.card}
      aria-label={`Fibre: ${title}`}
      style={zooming ? { viewTransitionName: ZOOM_NAME } : undefined}
    >
      {celebrating && <Confetti />}
      <h2 className={styles.title}>{title}</h2>
      <ProgressRing grams={shown} goal={DAILY_GOAL_G} />
      {/* Just logged: the countdown runs with the ring. */}
      <p className={styles.status}>{statusText(justAdded > 0 ? shown : grams, isToday)}</p>
      <dl className={styles.stats}>
        <div>
          <dt>Goal streak</dt>
          <dd>
            {streak} <span>{streak === 1 ? 'day' : 'days'}</span>
          </dd>
        </div>
        <div>
          <dt>Daily average</dt>
          <dd>
            {formatGrams(average)} <span>g</span>
          </dd>
        </div>
        <div>
          <dt>Best day</dt>
          <dd>
            {formatGrams(best)} <span>g</span>
          </dd>
        </div>
      </dl>
    </section>
  )
}
