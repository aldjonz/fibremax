import { useState } from 'react'
import { useNavigate, useParams, useViewTransitionState } from 'react-router'
import { Button } from '../components/Button.tsx'
import { IconButton } from '../components/IconButton.tsx'
import { IngredientRow } from '../components/IngredientRow.tsx'
import { ZoomScreen } from '../components/ZoomScreen.tsx'
import { useMeals, useRemoveMeal } from '../hooks/queries.ts'
import { timeOfDay } from '../lib/format.ts'
import { DAILY_GOAL_G, formatGrams } from '../lib/intake.ts'
import { bandFor } from '../lib/scoring.ts'
import { setZoomDirection } from '../lib/transitions.ts'
import page from './pages.module.css'
import styles from './MealPage.module.css'

const FIRST_HIGHLIGHT_MS = 480
const NEXT_HIGHLIGHT_MS = 240

const longDate = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

/** One logged meal: what was in it, and the way to take it back out. */
export function MealPage() {
  const { id } = useParams()
  // Opening or closing one of its foods: that row zooms, and the meal stays behind it.
  const atFood = useViewTransitionState(`/meal/${id}/food/:index`)
  // Coming back from a food, the highlights are already lit.
  const [animate] = useState(!atFood)
  return (
    <ZoomScreen background={atFood}>
      <MealContent animate={animate} />
    </ZoomScreen>
  )
}

function MealContent({ animate }: { animate: boolean }) {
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

  // High and good fibre foods light up in turn, once the screen has finished opening.
  const lights = meal.items.map((item) => bandFor(item.fibrePer100g) !== 'low')
  const rows = meal.items.map((item, index) => ({
    item,
    delay: animate ? FIRST_HIGHLIGHT_MS + NEXT_HIGHLIGHT_MS * lights.slice(0, index).filter(Boolean).length : null,
  }))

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
          {rows.map(({ item, delay }, index) => (
            <IngredientRow key={index} item={item} to={`/meal/${meal.id}/food/${index}`} delay={delay} />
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
