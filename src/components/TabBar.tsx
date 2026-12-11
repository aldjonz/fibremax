import { NavLink, Outlet } from 'react-router'
import { Icon, type IconName } from './Icon.tsx'
import { ScanButton } from './ScanButton.tsx'
import styles from './TabBar.module.css'

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Tracking', icon: 'ring' },
  { to: '/history', label: 'History', icon: 'clock' },
]

/** The main screens: whichever tab is open, with the tabs and Scan button along the bottom. */
export function TabScreens() {
  return (
    <>
      <Outlet />
      <nav className={styles.tabs} aria-label="Main">
        {TABS.map(({ to, label, icon }) => (
          <NavLink key={to} to={to} end className={({ isActive }) => [styles.tab, isActive ? styles.active : ''].join(' ')}>
            <Icon name={icon} size={20} />
            {label}
          </NavLink>
        ))}
      </nav>
      <ScanButton />
    </>
  )
}
