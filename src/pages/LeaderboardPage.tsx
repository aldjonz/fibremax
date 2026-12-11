import { useState } from 'react'
import { IconButton } from '../components/IconButton.tsx'
import { Avatar, StandingRow } from '../components/Leaderboard.tsx'
import { ZoomScreen } from '../components/ZoomScreen.tsx'
import { useMeals } from '../hooks/queries.ts'
import { useNow } from '../hooks/useNow.ts'
import { formatGrams, totalOn, totalsByDay, weekTotal } from '../lib/intake.ts'
import { chaseText, ordinal, standings, type Period } from '../lib/leaderboard.ts'
import page from './pages.module.css'
import styles from './LeaderboardPage.module.css'

const PERIODS: { id: Period; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This week' },
]

/** Everyone's fibre, ranked. Zooms out of the main screen's leaderboard card. */
export function LeaderboardPage() {
  const meals = useMeals()
  const now = useNow()
  const [period, setPeriod] = useState<Period>('week')

  const totals = totalsByDay(meals.data ?? [])
  const list = standings(period === 'week' ? weekTotal(totals, now) : totalOn(totals, now), period, now)
  const you = list.find((player) => player.isYou)!

  return (
    <ZoomScreen>
      <div className={page.backBar}>
        <IconButton icon="back" label="Back to home" tone="plain" to="/" />
      </div>
      <div className={[page.page, styles.body].join(' ')}>
        <h1 className={page.display}>Leaderboard</h1>
        <div className={styles.periods} role="group" aria-label="Period">
          {PERIODS.map(({ id, label }) => (
            <button key={id} type="button" className={styles.period} aria-pressed={period === id} onClick={() => setPeriod(id)}>
              {label}
            </button>
          ))}
        </div>

        {meals.isPending ? (
          <div className={page.skeleton} style={{ minHeight: 420 }} />
        ) : meals.isError ? (
          <p className={page.empty}>The leaderboard couldn't load. Check your connection and try again.</p>
        ) : (
          <>
            <p className={styles.chase}>
              <strong>You're {ordinal(you.rank)}</strong>
              <span>{chaseText(list)}</span>
            </p>

            <div className={styles.board}>
              {/* Shown second, first, third, as on a podium; read out in order. */}
              <ol className={styles.podium}>
                {list.slice(0, 3).map((player) => (
                  <li key={player.id} className={styles[`place${player.rank}`]}>
                    <Avatar player={player} size={player.rank === 1 ? 64 : 52} />
                    <span className={styles.podiumName}>{player.name}</span>
                    <span className={styles.block}>
                      <span className={styles.podiumRank}>{player.rank}</span>
                      <span className={styles.podiumGrams}>{formatGrams(player.grams)} g</span>
                    </span>
                  </li>
                ))}
              </ol>
              <ol className={styles.list} start={4}>
                {list.slice(3).map((player) => (
                  <li key={player.id}>
                    <StandingRow player={player} />
                  </li>
                ))}
              </ol>
            </div>

            <p className={page.muted}>
              {period === 'week' ? 'Starts again every Monday. ' : 'Starts again at midnight. '}
              The other players are examples for now.
            </p>
          </>
        )}
      </div>
    </ZoomScreen>
  )
}
