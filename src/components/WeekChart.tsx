import { DAILY_GOAL_G, dayKey, formatGrams, metGoal, totalOn, weekOf, type DayTotals } from '../lib/intake.ts'
import styles from './WeekChart.module.css'

const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'narrow' })
const longDate = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

interface WeekChartProps {
  totals: DayTotals
  today: Date
  selected: Date
  onSelect: (day: Date) => void
}

/** This week's fibre, a bar a day against the goal line. Tap a day to look back at it. */
export function WeekChart({ totals, today, selected, onSelect }: WeekChartProps) {
  const days = weekOf(today)
  const top = Math.max(DAILY_GOAL_G * 1.25, ...days.map((day) => totalOn(totals, day) * 1.15))
  const share = (grams: number) => `${(grams / top) * 100}%`

  return (
    <section className={styles.card} aria-labelledby="week-heading">
      <div className={styles.head}>
        <h2 id="week-heading" className={styles.title}>
          Fibre this week
        </h2>
        <span className={styles.note}>Goal {DAILY_GOAL_G} g a day</span>
      </div>

      <div className={styles.chart}>
        <div className={styles.plot} aria-hidden="true">
          <span className={styles.goal} style={{ bottom: share(DAILY_GOAL_G) }} />
        </div>
        {days.map((day) => {
          const grams = totalOn(totals, day)
          const isFuture = day > today
          const isSelected = dayKey(day) === dayKey(selected)
          const reached = metGoal(grams)
          return (
            <button
              key={dayKey(day)}
              type="button"
              className={styles.day}
              disabled={isFuture}
              aria-pressed={isSelected}
              aria-label={`${longDate.format(day)}: ${formatGrams(grams)} grams${reached ? ', goal reached' : ''}`}
              onClick={() => onSelect(day)}
            >
              <span className={styles.column}>
                {isSelected && grams > 0 && <span className={styles.value}>{formatGrams(grams)} g</span>}
                <span className={[styles.bar, reached ? styles.reached : ''].join(' ')} style={{ height: share(grams) }} />
              </span>
              <span className={[styles.label, isSelected ? styles.selected : ''].join(' ')}>{weekday.format(day)}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
