import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'
import styles from './Button.module.css'

type Variant = 'primary' | 'secondary' | 'quiet' | 'on-camera'

interface Common {
  variant?: Variant
  size?: 'md' | 'lg'
  block?: boolean
  icon?: ReactNode
  children: ReactNode
}

type AsLink = Common & { to: string }
type AsButton = Common & { to?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>

/** Pill button. Pass `to` to render a router link styled as a button. */
export function Button(props: AsLink | AsButton) {
  const { variant = 'primary', size = 'md', block = false, icon, children } = props
  const className = [styles.button, styles[variant], styles[size], block ? styles.block : ''].join(' ')

  if (props.to !== undefined) {
    return (
      <Link to={props.to} className={className} viewTransition>
        {icon}
        {children}
      </Link>
    )
  }

  const { variant: _v, size: _s, block: _b, icon: _i, children: _c, to: _t, type = 'button', ...rest } = props
  return (
    <button type={type} className={className} {...rest}>
      {icon}
      {children}
    </button>
  )
}
