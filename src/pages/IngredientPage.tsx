import { useParams } from 'react-router'
import { Button } from '../components/Button.tsx'
import { FibreBadge } from '../components/FibreBadge.tsx'
import { IconButton } from '../components/IconButton.tsx'
import { ResearchSection } from '../components/ResearchSection.tsx'
import { ZoomScreen } from '../components/ZoomScreen.tsx'
import { useMeals } from '../hooks/queries.ts'
import { formatGrams } from '../lib/intake.ts'
import { bandFor, thresholdText } from '../lib/scoring.ts'
import page from './pages.module.css'
import styles from './IngredientPage.module.css'

/** One food from a logged meal, and the studies on it. Zooms out of its row on the meal. */
export function IngredientPage() {
  return (
    <ZoomScreen>
      <IngredientContent />
    </ZoomScreen>
  )
}

function IngredientContent() {
  const { id, index } = useParams()
  const meals = useMeals()
  const item = meals.data?.find((meal) => meal.id === id)?.items[Number(index)]

  if (!item) {
    return (
      <div className={page.page}>
        {meals.isPending ? (
          <div className={page.skeleton} style={{ minHeight: 160 }} />
        ) : (
          <>
            <h1 className={page.display}>Food not found</h1>
            <p className={page.lede}>Its meal may have been removed, or logged on another device.</p>
            <Button to="/history">Back to history</Button>
          </>
        )}
      </div>
    )
  }

  const band = bandFor(item.fibrePer100g)
  return (
    <>
      <div className={page.backBar}>
        <IconButton icon="back" label="Back to the meal" tone="plain" to={`/meal/${id}`} />
      </div>

      <div className={[page.page, styles.body].join(' ')}>
        <h1 className={page.display}>{item.foodName}</h1>

        <section className={[styles.card, styles[band]].join(' ')} aria-label="Fibre">
          {band !== 'low' && <FibreBadge band={band} />}
          <p className={styles.grams}>{formatGrams(item.fibreG)} g fibre</p>
          <p>
            in your {item.grams} g portion, or {formatGrams(item.fibrePer100g)} g per 100 g
          </p>
          <p className={styles.small}>
            {thresholdText(band)}.{' '}
            {item.source === 'AI estimate' ? 'The fibre is an AI estimate, so it may be off.' : `Fibre data: ${item.source}.`}
          </p>
        </section>

        <ResearchSection foodName={item.foodName} />
      </div>
    </>
  )
}
