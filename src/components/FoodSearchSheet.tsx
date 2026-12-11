import { useState, type ReactNode } from 'react'
import { useFoodSearch } from '../hooks/queries.ts'
import { isDemoMode } from '../lib/api/index.ts'
import type { FoodMatch } from '../lib/types.ts'
import { Sheet, TextField } from './Bits.tsx'
import { Button } from './Button.tsx'
import { Icon } from './Icon.tsx'
import styles from './FoodSearchSheet.module.css'

interface FoodSearchSheetProps {
  title: string
  /** The header button that closes the sheet. */
  closeLabel: string
  closeIcon?: ReactNode
  onClose: () => void
  onChoose: (food: FoodMatch) => void
  saving?: boolean
}

/** Bottom sheet for typing a food's name and picking it from the food table. */
export function FoodSearchSheet({ title, closeLabel, closeIcon, onClose, onChoose, saving = false }: FoodSearchSheetProps) {
  const [query, setQuery] = useState('')
  const search = useFoodSearch(query)
  const matches = search.data ?? []
  const hasQuery = query.trim().length > 0

  return (
    <Sheet
      title={title}
      onClose={onClose}
      fixedHeight
      headerAction={(close) => (
        <Button variant="quiet" icon={closeIcon} onClick={close}>
          {closeLabel}
        </Button>
      )}
    >
      {/* Suggestions sit above the input, best match nearest to it, so nothing jumps as you type. */}
      <div className={styles.results}>
        {!hasQuery && <p className={styles.resultsNote}>Start typing a food, like lentils, pasta or apple.</p>}
        {hasQuery && matches.length === 0 && !search.isFetching && (
          <p className={styles.noMatches}>No match yet. Try a simpler name, like "lentils".</p>
        )}
        {matches.length > 0 && (
          <ul className={styles.matches} aria-label="Matching foods">
            {matches.map((food) => (
              <li key={food.id}>
                <button type="button" className={styles.match} onClick={() => onChoose(food)} disabled={saving}>
                  {food.name}
                  <Icon name="chevron" size={18} strokeWidth={2} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <TextField
        label="Food name"
        hint={isDemoMode ? 'Demo food list for now; UK food data is coming' : 'Matched against UK food data'}
        type="search"
        autoComplete="off"
        placeholder="e.g. lentils, pasta, apple"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
    </Sheet>
  )
}
