import { useParams } from 'react-router'
import { Button } from '../components/Button.tsx'
import { BandChip, EvidenceBadge } from '../components/Chips.tsx'
import { IconButton } from '../components/IconButton.tsx'
import { ZoomScreen } from '../components/ZoomScreen.tsx'
import { ScoreRing } from '../components/ScoreRing.tsx'
import { useResearch, useScan } from '../hooks/queries.ts'
import { formatFibre, HIGH_FIBRE_G, SOURCE_OF_FIBRE_G } from '../lib/scoring.ts'
import type { Scan } from '../lib/types.ts'
import page from './pages.module.css'
import styles from './ResultPage.module.css'

const methodText = {
  photo: 'Identified from your photo',
  barcode: 'Found by barcode',
  typed: 'You typed this food',
} as const

function thresholdText(scan: Scan): string {
  if (scan.band === 'high') return `UK "high fibre" starts at ${HIGH_FIBRE_G} g per 100 g`
  if (scan.band === 'source') return `${SOURCE_OF_FIBRE_G} g+ is a "source of fibre"; ${HIGH_FIBRE_G} g+ is high`
  return `Below ${SOURCE_OF_FIBRE_G} g per 100 g, the UK "source of fibre" mark`
}

const researchNote = {
  demo: 'Example research cards. Live research from PubMed is coming. Not medical advice.',
  papers: 'The strongest matching PubMed papers on fibre and gut health. Not medical advice.',
  ai: 'AI summary of published papers on PubMed. Check the sources. Not medical advice.',
} as const

/** Zooms out of the scan row (or the camera) that opened it. */
export function ResultPage() {
  return (
    <ZoomScreen>
      <ResultContent />
    </ZoomScreen>
  )
}

function ResultContent() {
  const { id = '' } = useParams()
  const scan = useScan(id)
  const research = useResearch(scan.data?.foodName)

  if (scan.isPending) {
    return (
      <div className={page.page}>
        <div className={page.skeleton} style={{ minHeight: 160 }} />
      </div>
    )
  }

  if (!scan.data) {
    return (
      <div className={page.page}>
        <h1 className={page.display}>Scan not found</h1>
        <p className={page.lede}>This scan may have been made on another device.</p>
        <Button to="/research/scan">Scan a food</Button>
      </div>
    )
  }

  const result = scan.data
  return (
    <>
      <div className={page.backBar}>
        <IconButton icon="back" label="Back to all scans" tone="plain" to="/research" />
        <span className={styles.method}>{methodText[result.method]}</span>
      </div>

      <div className={[page.page, styles.body].join(' ')}>
        <h1 className={page.display}>{result.foodName}</h1>

        <section className={styles.scoreCard} aria-label="Fibre score">
          <ScoreRing score={result.score} />
          <div className={styles.scoreFacts}>
            <BandChip band={result.band} />
            <span className={styles.grams}>
              {formatFibre(result.fibrePer100g)} <span className={styles.per}>per 100 g</span>
            </span>
            <span className={styles.threshold}>{thresholdText(result)}</span>
          </div>
          <p className={styles.dataSource}>
            {result.source === 'AI estimate'
              ? 'Fibre figure is an AI estimate from your photo, so it may be off.'
              : `Fibre data: ${result.source}`}
          </p>
        </section>

        <section className={page.stack} aria-labelledby="research-heading">
          <h2 id="research-heading" className={styles.researchHeading}>
            Fibre &amp; gut health research
          </h2>
          {research.isPending ? (
            <>
              <div className={page.skeleton} />
              <div className={page.skeleton} />
              <div className={page.skeleton} />
            </>
          ) : research.isError ? (
            <p className={page.empty}>Research couldn't load right now.</p>
          ) : (
            <ul className={page.list}>
              {research.data.claims.map((claim) => (
                <li key={claim.claim} className={styles.claim}>
                  <div className={styles.claimTop}>
                    <span className={styles.claimText}>{claim.claim}</span>
                    <EvidenceBadge level={claim.evidence} />
                  </div>
                  <span className={styles.claimMeta}>
                    {claim.studyType} ·{' '}
                    {claim.sources.map((source) => (
                      <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
                        {source.title}
                      </a>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className={page.muted}>
          {research.data ? researchNote[research.data.kind] : researchNote.ai}
        </p>

        <div className={styles.footer}>
          <Button to="/research/scan" size="lg" block>
            Scan another food
          </Button>
        </div>
      </div>
    </>
  )
}
