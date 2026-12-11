import { useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Button } from '../components/Button.tsx'
import { FoodSearchSheet } from '../components/FoodSearchSheet.tsx'
import { Icon } from '../components/Icon.tsx'
import { IconButton } from '../components/IconButton.tsx'
import { ZoomScreen } from '../components/ZoomScreen.tsx'
import { useAddMeal, useMeals } from '../hooks/queries.ts'
import type { LogState } from '../hooks/useCameraFlow.ts'
import { useNow } from '../hooks/useNow.ts'
import { DAILY_GOAL_G, fibreIn, formatGrams, totalOn, totalsByDay } from '../lib/intake.ts'
import { MAX_GRAMS, stepGrams, typicalPortion } from '../lib/portions.ts'
import { setZoomDirection } from '../lib/transitions.ts'
import type { DraftItem, FoodMatch } from '../lib/types.ts'
import page from './pages.module.css'
import styles from './LogPage.module.css'

/** Check what the camera saw, fix the portions, then add it to the day. */
export function LogPage() {
  const state = useLocation().state as LogState | null
  if (!state?.items?.length) return <Navigate to="/" replace />
  return (
    <ZoomScreen>
      <Review {...state} />
    </ZoomScreen>
  )
}

/** Grams is null while its box is empty. */
type Row = Omit<DraftItem, 'grams'> & { key: number; grams: number | null }

function Review({ items, method, photo }: LogState) {
  const navigate = useNavigate()
  const nextKey = useRef(items.length)
  const [rows, setRows] = useState<Row[]>(() => items.map((item, key) => ({ ...item, key })))
  const [photoGone, setPhotoGone] = useState(false)
  const [adding, setAdding] = useState(false)
  const addMeal = useAddMeal()
  const meals = useMeals()
  const today = useNow()

  const before = totalOn(totalsByDay(meals.data ?? []), today)
  const total = rows.reduce((sum, row) => sum + fibreIn(row.food.fibrePer100g, row.grams ?? 0), 0)
  const ready = rows.length > 0 && rows.every((row) => row.grams !== null && row.grams >= 1)

  const setGrams = (key: number, grams: number | null) =>
    // "2 slices" may no longer be true. Still say something, so the buttons don't move mid-tap.
    setRows((list) => list.map((row) => (row.key === key ? { ...row, grams, portion: row.portion && 'your portion' } : row)))
  const remove = (key: number) => setRows((list) => list.filter((row) => row.key !== key))
  const add = (food: FoodMatch) => {
    const key = nextKey.current++
    setRows((list) => [...list, { key, food, label: food.name, ...typicalPortion(food.name) }])
    setAdding(false)
  }

  const save = async () => {
    try {
      const meal = await addMeal.mutateAsync({ items: rows.map((row) => ({ ...row, grams: row.grams! })), method })
      setZoomDirection('close')
      navigate('/', { replace: true, viewTransition: true, state: { added: meal.fibreG } })
    } catch {
      // shown above the button
    }
  }

  const percent = (grams: number) => `${Math.min(100, (grams / DAILY_GOAL_G) * 100)}%`

  return (
    <div className={styles.screen}>
      <div className={styles.scroller}>
        <div className={page.backBar}>
          <IconButton icon="close" label="Discard and go home" tone="plain" to="/" />
        </div>
        <div className={[page.page, styles.body].join(' ')}>
          <div className={styles.head}>
            <div>
              <h1 className={page.display}>Look right?</h1>
              <p className={styles.lede}>Portions are estimates, so change anything that's off.</p>
            </div>
            {photo && !photoGone && <img className={styles.photo} src={photo} alt="Your food" onError={() => setPhotoGone(true)} />}
          </div>

          {rows.length > 0 ? (
            <ul className={page.list}>
              {rows.map((row) => (
                <li key={row.key}>
                  <FoodRow row={row} onGrams={(grams) => setGrams(row.key, grams)} onRemove={() => remove(row.key)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className={page.empty}>Nothing left on the plate. Add a food to log it.</p>
          )}

          <Button variant="secondary" icon={<Icon name="plus" size={18} strokeWidth={2.2} />} onClick={() => setAdding(true)}>
            Add a food
          </Button>
        </div>
      </div>

      <div className={styles.footer}>
        <div className={styles.summary}>
          <span>Today's fibre</span>
          <span>
            {formatGrams(before)} g <span aria-hidden="true">→</span>
            <span className="visually-hidden">becomes</span> <strong>{formatGrams(before + total)} g</strong> of {DAILY_GOAL_G} g
          </span>
        </div>
        <div className={styles.meter} aria-hidden="true">
          <span className={styles.meterAfter} style={{ width: percent(before + total) }} />
          <span className={styles.meterBefore} style={{ width: percent(before) }} />
        </div>
        {addMeal.isError && (
          <p className={styles.error} role="alert">
            We couldn't save that. Check your connection and try again.
          </p>
        )}
        <Button size="lg" block onClick={save} disabled={!ready || addMeal.isPending}>
          {addMeal.isPending ? 'Adding…' : `Add ${formatGrams(total)} g to today`}
        </Button>
      </div>

      {adding && (
        <FoodSearchSheet title="Add a food" closeLabel="Cancel" onClose={() => setAdding(false)} onChoose={add} />
      )}
    </div>
  )
}

/** One food on the plate, with its portion. */
function FoodRow({ row, onGrams, onRemove }: { row: Row; onGrams: (grams: number | null) => void; onRemove: () => void }) {
  const { label, portion, food } = row
  const notes = [portion, food.source === 'AI estimate' ? 'fibre is an estimate' : ''].filter(Boolean).join(', ').replace(/^./, (letter) => letter.toUpperCase())
  return (
    <div className={styles.row}>
      <div className={styles.rowText}>
        <span className={styles.name}>{label}</span>
        {notes && <span className={styles.notes}>{notes}</span>}
      </div>
      <span className={styles.fibre}>{formatGrams(fibreIn(food.fibrePer100g, row.grams ?? 0))} g</span>

      <div className={styles.stepper}>
        <button type="button" aria-label={`Less ${label}`} onClick={() => onGrams(stepGrams(row.grams ?? 0, -1))}>
          <Icon name="minus" size={20} strokeWidth={2.2} />
        </button>
        <label className={styles.grams}>
          <span className="visually-hidden">Grams of {label}</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_GRAMS}
            value={row.grams ?? ''}
            onFocus={(event) => event.target.select()}
            onChange={(event) => {
              const value = Math.round(event.target.valueAsNumber)
              onGrams(Number.isNaN(value) ? null : Math.min(MAX_GRAMS, Math.max(0, value)))
            }}
          />
          <span aria-hidden="true">g</span>
        </label>
        <button type="button" aria-label={`More ${label}`} onClick={() => onGrams(stepGrams(row.grams ?? 0, 1))}>
          <Icon name="plus" size={20} strokeWidth={2.2} />
        </button>
      </div>
      <button type="button" className={styles.remove} aria-label={`Remove ${label}`} onClick={onRemove}>
        <Icon name="close" size={18} strokeWidth={2} />
      </button>
    </div>
  )
}
