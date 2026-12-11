import { useNavigate, useParams } from 'react-router'
import { Button } from '../components/Button.tsx'
import { IconButton } from '../components/IconButton.tsx'
import { ZoomScreen } from '../components/ZoomScreen.tsx'
import { useMeals, useRemoveMeal } from '../hooks/queries.ts'
import { timeOfDay } from '../lib/format.ts'
import { DAILY_GOAL_G, formatGrams } from '../lib/intake.ts'
import { setZoomDirection } from '../lib/transitions.ts'
import page from './pages.module.css'
import styles from './MealPage.module.css'

const longDate = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

/** One logged meal: what was in it, and the way to take it back out. */
export function MealPage() {
  return (
    <ZoomScreen>
      <MealContent />
    </ZoomScreen>
  )
}

function MealContent() {
  const { id } = useParams()
  const navigate = useNavigate()
  const meals = useMeals()
  const removeMeal = useRemoveMeal()
  const meal = meals.data?.find((entry) => entry.id === id)

  if (!meal) {
    return (
      <div className={page.page}>
        {meals.isPending || removeMeal.isSuccess ? (
          <div className={page.skeleton} style={{ minHeight: 160 }} />
        ) : (
          <>
            <h1 className={page.display}>Meal not found</h1>
            <p className={page.lede}>It may have been removed, or logged on another device.</p>
            <Button to="/history">Back to history</Button>
          </>
        )}
      </div>
    )
  }

  const remove = async () => {
    try {
      await removeMeal.mutateAsync(meal.id)
    } catch {
      return // shown below the items
    }
    setZoomDirection('close')
    navigate('/history', { replace: true, viewTransition: true })
  }

  const sources = [...new Set(meal.items.map((item) => item.source))]
  return (
    <>
      <div className={page.backBar}>
        <IconButton icon="back" label="Back to history" tone="plain" to="/history" />
        <span className={styles.when}>
          {longDate.format(new Date(meal.eatenAt))}, {timeOfDay(meal.eatenAt)}
        </span>
      </div>

      <div className={[page.page, styles.body].join(' ')}>
        <section className={styles.total} aria-label="Total fibre">
          <h1 className={styles.grams}>{formatGrams(meal.fibreG)} g fibre</h1>
          <p>{Math.round((meal.fibreG / DAILY_GOAL_G) * 100)}% of your daily goal</p>
        </section>

        <ul className={styles.items}>
          {meal.items.map((item, index) => (
            <li key={index}>
              <span className={styles.text}>
                <span className={styles.name}>{item.foodName}</span>
                <span className={styles.meta}>
                  {item.grams} g portion, {formatGrams(item.fibrePer100g)} g fibre per 100 g
                </span>
              </span>
              <span className={styles.itemGrams}>{formatGrams(item.fibreG)} g</span>
            </li>
          ))}
        </ul>

        <p className={page.muted}>
          {sources.includes('AI estimate')
            ? "Some of these foods aren't in the UK food data, so their fibre is an AI estimate."
            : `Fibre data: ${sources.join(', ')}`}
        </p>

        <div className={styles.footer}>
          {removeMeal.isError && <p role="alert">We couldn't remove that. Check your connection and try again.</p>}
          <Button variant="secondary" size="lg" block onClick={remove} disabled={removeMeal.isPending}>
            {removeMeal.isPending ? 'Removing…' : 'Remove from my day'}
          </Button>
        </div>
      </div>
    </>
  )
}
