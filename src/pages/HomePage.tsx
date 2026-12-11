import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { Button } from '../components/Button.tsx'
import { LeaderboardCard } from '../components/Leaderboard.tsx'
import { BrandMark } from '../components/Logo.tsx'
import { TodayCard } from '../components/TodayCard.tsx'
import { WeekChart } from '../components/WeekChart.tsx'
import { useMeals } from '../hooks/queries.ts'
import { useNow } from '../hooks/useNow.ts'
import { bestDay, dailyAverage, dayKey, goalStreak, totalOn, totalsByDay, weekTotal } from '../lib/intake.ts'
import { standings } from '../lib/leaderboard.ts'
import { SPLASH_LOGO, useSplashPhase } from '../lib/splash.ts'
import page from './pages.module.css'
import styles from './HomePage.module.css'

const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long' })

/** The Tracking tab: today's fibre ring, the week and the leaderboard. */
export function HomePage() {
  const meals = useMeals()
  const now = useNow()
  const splash = useSplashPhase()
  const location = useLocation()
  // Set when arriving from logging something, so the ring can fill up.
  const [justAdded, setJustAdded] = useState<number>((location.state as { added?: number } | null)?.added ?? 0)
  const [picked, setPicked] = useState<Date | null>(null)

  // Forget it in the browser's history, so a reload doesn't celebrate again.
  useEffect(() => {
    if (justAdded > 0) window.history.replaceState({ ...window.history.state, usr: null }, '')
  }, [justAdded])

  const logged = meals.data ?? []
  const totals = totalsByDay(logged)
  const day = picked ?? now
  const isToday = dayKey(day) === dayKey(now)
  const title = isToday ? 'Today' : weekday.format(day)
  const grams = totalOn(totals, day)

  const pickDay = (next: Date) => {
    setJustAdded(0)
    setPicked(dayKey(next) === dayKey(now) ? null : next)
  }

  return (
    <div className={[page.page, page.withNav].join(' ')}>
      {/* Headline on the left, the logo standing on the card on the right. */}
      <div>
        <header className={styles.hero}>
          <div className={styles.words}>
            <h1 className={[page.display, styles.headline].join(' ')}>Are you Fibremaxxing?</h1>
            <p className={styles.lede}>Snap what you eat and fill your ring.</p>
          </div>
          <BrandMark
            className={styles.logo}
            sizes="(min-width: 430px) 130px, 32vw"
            linked
            style={
              splash === 'showing'
                ? { visibility: 'hidden' }
                : splash === 'arriving'
                  ? { viewTransitionName: SPLASH_LOGO }
                  : undefined
            }
          />
        </header>

        {meals.isPending ? (
          <div className={page.skeleton} style={{ minHeight: 400 }} />
        ) : meals.isError ? (
          <div className={[page.empty, styles.error].join(' ')} role="alert">
            <p>We couldn't load your fibre diary. Check your connection and try again.</p>
            <Button onClick={() => meals.refetch()} disabled={meals.isFetching}>
              Try again
            </Button>
          </div>
        ) : (
          <TodayCard
            title={title}
            grams={grams}
            isToday={isToday}
            justAdded={justAdded}
            paused={splash === 'showing'}
            streak={goalStreak(totals, now)}
            average={dailyAverage(totals, now)}
            best={bestDay(totals)}
          />
        )}
      </div>

      {meals.data && (
        <>
          <WeekChart totals={totals} today={now} selected={day} onSelect={pickDay} />

          <LeaderboardCard list={standings(weekTotal(totals, now), 'week', now)} />
        </>
      )}
    </div>
  )
}
