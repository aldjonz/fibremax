import { Icon } from './Icon.tsx'
import styles from './FibreBadge.module.css'

/** The reward on a high or good fibre food in a meal. */
export function FibreBadge({ band }: { band: 'high' | 'source' }) {
  return (
    <span className={[styles.badge, styles[band]].join(' ')}>
      <Icon name={band === 'high' ? 'star' : 'check'} size={13} strokeWidth={3} />
      {band === 'high' ? 'High fibre' : 'Good fibre'}
    </span>
  )
}
