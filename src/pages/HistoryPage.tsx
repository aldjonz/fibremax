import { Button } from '../components/Button.tsx'
import { Icon } from '../components/Icon.tsx'
import { MealRow } from '../components/MealRow.tsx'
import { useMeals } from '../hooks/queries.ts'
import { useNow } from '../hooks/useNow.ts'
import { addDays, DAILY_GOAL_G, dayKey, formatGrams, mealsByDay, metGoal } from '../lib/intake.ts'
import page from './pages.module.css'
import styles from './HistoryPage.module.css'

const longDate = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

function dayTitle(date: Date, today: Date): string {
  if (dayKey(date) === dayKey(today)) return 'Today'
  if (dayKey(date) === dayKey(addDays(today, -1))) return 'Yesterday'
  return longDate.format(date)
}

/** Everything logged, newest day first. */
export function HistoryPage() {
  const meals = useMeals()
  const now = useNow()

  return (
    <div className={[page.page, page.withNav, styles.page].join(' ')}>
      <h1 className={page.display}>History</h1>

      {meals.isPending ? (
        <>
          <div className={page.skeleton} />
          <div className={page.skeleton} />
          <div className={page.skeleton} />
        </>
      ) : meals.isError ? (
        <div className={[page.empty, styles.error].join(' ')} role="alert">
          <p>We couldn't load your history. Check your connection and try again.</p>
          <Button onClick={() => meals.refetch()} disabled={meals.isFetching}>
            Try again
          </Button>
        </div>
      ) : (
        // Today is always there, even before anything's been eaten.
        mealsByDay(meals.data, now).map((day) => (
          <section key={dayKey(day.date)} className={page.stack} aria-label={dayTitle(day.date, now)}>
            <div className={styles.head}>
              <h2 className={page.h2}>{dayTitle(day.date, now)}</h2>
              <span className={styles.total}>
                {metGoal(day.grams) && (
                  <span className={styles.reached}>
                    <Icon name="check" size={14} strokeWidth={3} />
                    <span className="visually-hidden">Goal reached,</span>
                  </span>
                )}
                <strong>{formatGrams(day.grams)} g</strong> of {DAILY_GOAL_G} g
              </span>
            </div>
            {day.meals.length > 0 ? (
              <ul className={page.list}>
                {day.meals.map((meal) => (
                  <li key={meal.id}>
                    <MealRow meal={meal} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className={page.empty}>Nothing yet. Tap Scan before your next snack or meal.</p>
            )}
          </section>
        ))
      )}
    </div>
  )
}
