import type { ButtonHTMLAttributes } from 'react'
import { Link } from 'react-router'
import { Icon, type IconName } from './Icon.tsx'
import styles from './IconButton.module.css'

interface Common {
  icon: IconName
  /** Required: icon-only controls need an accessible name. */
  label: string
  tone?: 'surface' | 'camera' | 'plain'
  size?: 44 | 52
}

type AsLink = Common & { to: string }
type AsButton = Common & { to?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>

export function IconButton(props: AsLink | AsButton) {
  const { icon, label, tone = 'surface', size = 44 } = props
  const className = [styles.iconButton, styles[tone], size === 52 ? styles.large : ''].join(' ')
  const glyph = <Icon name={icon} size={size === 52 ? 24 : 20} />

  if (props.to !== undefined) {
    return (
      <Link to={props.to} aria-label={label} className={className} viewTransition>
        {glyph}
      </Link>
    )
  }
  const { icon: _i, label: _l, tone: _t, size: _s, to: _to, type = 'button', ...rest } = props
  return (
    <button type={type} aria-label={label} className={className} {...rest}>
      {glyph}
    </button>
  )
}
