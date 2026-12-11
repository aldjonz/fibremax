import { Link, useViewTransitionState } from 'react-router'
import { formatGrams } from '../lib/intake.ts'
import { chaseText, ordinal, type Standing } from '../lib/leaderboard.ts'
import { ZOOM_NAME } from '../lib/transitions.ts'
import { Icon } from './Icon.tsx'
import styles from './Leaderboard.module.css'

const TINTS = ['mint', 'peach', 'sunken'] as const

/** A player's initial on one of the brand colours; yours is always yellow. */
export function Avatar({ player, size = 36 }: { player: Standing; size?: number }) {
  const tint = player.isYou ? 'highlight' : TINTS[(player.id.charCodeAt(0) + player.id.length) % TINTS.length]
  return (
    <span
      className={styles.avatar}
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.44), background: `var(--color-${tint})` }}
    >
      {player.name.charAt(0)}
    </span>
  )
}

export function StandingRow({ player }: { player: Standing }) {
  return (
    <span className={[styles.row, player.isYou ? styles.you : ''].join(' ')}>
      <span className={styles.rank}>
        <span className="visually-hidden">Rank </span>
        {player.rank}
      </span>
      <Avatar player={player} />
      <span className={styles.name}>{player.name}</span>
      <span className={styles.grams}>{formatGrams(player.grams)} g</span>
    </span>
  )
}

/** Main-screen card: your place, and the people either side of you. Opens the full leaderboard. */
export function LeaderboardCard({ list }: { list: Standing[] }) {
  const zooming = useViewTransitionState('/leaderboard')
  const index = list.findIndex((player) => player.isYou)
  const start = Math.min(Math.max(0, index - 1), list.length - 3)
  return (
    <Link
      to="/leaderboard"
      className={styles.card}
      viewTransition
      style={zooming ? { viewTransitionName: ZOOM_NAME } : undefined}
    >
      <span className={styles.cardHead}>
        <span className={styles.trophy}>
          <Icon name="trophy" size={22} />
        </span>
        <span className={styles.cardText}>
          <span className={styles.cardTitle}>You're {ordinal(list[index].rank)} this week</span>
          <span className={styles.cardMeta}>{chaseText(list)}</span>
        </span>
        <Icon name="chevron" size={18} strokeWidth={2} />
      </span>
      <span className={styles.rows}>
        {list.slice(start, start + 3).map((player) => (
          <StandingRow key={player.id} player={player} />
        ))}
      </span>
    </Link>
  )
}
