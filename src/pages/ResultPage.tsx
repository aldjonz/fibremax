import { useParams } from 'react-router'
import { Button } from '../components/Button.tsx'
import { BandChip } from '../components/Chips.tsx'
import { IconButton } from '../components/IconButton.tsx'
import { ZoomScreen } from '../components/ZoomScreen.tsx'
import { ResearchSection } from '../components/ResearchSection.tsx'
import { ScoreRing } from '../components/ScoreRing.tsx'
import { useScan } from '../hooks/queries.ts'
import { formatFibre, thresholdText } from '../lib/scoring.ts'
import page from './pages.module.css'
import styles from './ResultPage.module.css'

const methodText = {
  photo: 'Identified from your photo',
  barcode: 'Found by barcode',
  typed: 'You typed this food',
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
            <span className={styles.threshold}>{thresholdText(result.band)}</span>
          </div>
          <p className={styles.dataSource}>
            {result.source === 'AI estimate'
              ? 'Fibre figure is an AI estimate from your photo, so it may be off.'
              : `Fibre data: ${result.source}`}
          </p>
        </section>

        <ResearchSection foodName={result.foodName} />

        <div className={styles.footer}>
          <Button to="/research/scan" size="lg" block>
            Scan another food
          </Button>
        </div>
      </div>
    </>
  )
}
