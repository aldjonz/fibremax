import { LifetimeCard } from '../components/LifetimeCard.tsx'
import { ScanButton } from '../components/ScanButton.tsx'
import { ScanRow } from '../components/ScanRow.tsx'
import { useScans, useStats } from '../hooks/queries.ts'
import page from './pages.module.css'

/**
 * The start of the research path: everyone's single-food scans, each leading to its score and the
 * research behind it. Hidden for now: reachable at /research, but nothing links here.
 */
export function ResearchPage() {
  const stats = useStats()
  const scans = useScans()

  return (
    <>
      <div className={[page.page, page.withNav].join(' ')}>
        <h1 className={page.display}>Is it high in fibre?</h1>
        <p className={page.lede}>Snap a food or scan its barcode to see how much fibre it gives your gut.</p>

        {stats.data ? (
          <LifetimeCard stats={stats.data} variant="full" />
        ) : (
          <div className={page.skeleton} style={{ minHeight: 164 }} />
        )}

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
      </div>

      <ScanButton to="/research/scan" />
    </>
  )
}
