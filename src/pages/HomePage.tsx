import { Link } from 'react-router'
import { LifetimeCard } from '../components/LifetimeCard.tsx'
import { BrandMark } from '../components/Logo.tsx'
import { SPLASH_LOGO, useSplashPhase } from '../lib/splash.ts'
import { ScanButton } from '../components/ScanButton.tsx'
import { ScanRow } from '../components/ScanRow.tsx'
import { useScans, useStats } from '../hooks/queries.ts'
import page from './pages.module.css'
import styles from './HomePage.module.css'

/** The one main screen: lifetime score and everyone's scans, with a Scan button. */
export function HomePage() {
  const stats = useStats()
  const scans = useScans()
  const splash = useSplashPhase()

  return (
    <>
      <div className={[page.page, page.withNav].join(' ')}>
        {/* Headline across the top; intro and logo below, the logo standing on the score card. */}
        <div>
          <header className={styles.hero}>
            <h1 className={[page.display, styles.headline].join(' ')}>Are you Fibremaxxing?</h1>
            <p className={[page.lede, styles.lede].join(' ')}>
              Snap a food or scan its barcode to see how much fibre it gives your gut.
            </p>
            <BrandMark
              className={styles.logo}
              sizes="(min-width: 430px) 165px, 40vw"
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

          {stats.data ? (
            <LifetimeCard stats={stats.data} variant="full" />
          ) : (
            <div className={page.skeleton} style={{ minHeight: 164 }} />
          )}
        </div>

        <section className={page.stack} aria-labelledby="all-heading">
          <h2 id="all-heading" className={page.h2}>
            All scans
          </h2>
          {scans.isPending ? (
            <div className={page.skeleton} />
          ) : scans.data?.length ? (
            <ul className={page.list}>
              {scans.data.map((scan) => (
                <li key={scan.id}>
                  <ScanRow scan={scan} showBand />
                </li>
              ))}
            </ul>
          ) : (
            <p className={page.empty}>No scans yet. Tap Scan to check your first food.</p>
          )}
        </section>

        <Link to="/styleguide" className={styles.footerLink}>
          Design system
        </Link>
      </div>

      <ScanButton />
    </>
  )
}
