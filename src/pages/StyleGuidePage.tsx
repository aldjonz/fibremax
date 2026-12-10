import type { ReactNode } from 'react'
import { Notice, StatusPill, TextField } from '../components/Bits.tsx'
import { Logo } from '../components/Logo.tsx'
import { Button } from '../components/Button.tsx'
import { BandChip, EvidenceBadge } from '../components/Chips.tsx'
import { Icon, type IconName } from '../components/Icon.tsx'
import { IconButton } from '../components/IconButton.tsx'
import { LifetimeCard } from '../components/LifetimeCard.tsx'
import { ScanRow } from '../components/ScanRow.tsx'
import { ScoreRing } from '../components/ScoreRing.tsx'
import { tokens } from '../design/tokens.ts'
import type { Scan } from '../lib/types.ts'
import page from './pages.module.css'
import styles from './StyleGuidePage.module.css'

const sampleScan: Scan = {
  id: 'sample',
  foodName: 'Porridge oats',
  method: 'photo',
  fibrePer100g: 9,
  score: 90,
  band: 'high',
  source: 'Sample',
  createdAt: new Date(Date.now() - 120_000).toISOString(),
}

const icons: IconName[] = ['camera', 'barcode', 'keyboard', 'close', 'back', 'chevron', 'info', 'clock', 'flash', 'check', 'image']

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      {children}
    </section>
  )
}

/** Living reference for the Fibremax design system: every token and component. */
export function StyleGuidePage() {
  return (
    <div className={page.page}>
      <div className={styles.header}>
        <IconButton icon="back" label="Back to home" tone="plain" to="/" />
        <h1 className={page.display}>Design system</h1>
      </div>
      <p className={page.lede}>Direction A, Cream &amp; Cobalt. Tokens live in src/design/tokens.ts.</p>

      <Section title="Colour">
        <div className={styles.swatches}>
          {Object.entries(tokens.color).map(([name, value]) => (
            <div key={name} className={styles.swatch}>
              <span className={styles.chipColour} style={{ background: `var(--color-${name})` }} />
              <span className={styles.tokenName}>{name}</span>
              <span className={styles.tokenValue}>{value}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type">
        <div className={styles.typeSamples}>
          {(['hero', '3xl', '2xl', 'xl'] as const).map((size) => (
            <span key={size} className={styles.display} style={{ fontSize: `var(--size-${size})` }}>
              Display {tokens.size[size]}
            </span>
          ))}
          {(['lg', 'lead', 'base', 'md', 'sm', 'xs'] as const).map((size) => (
            <span key={size} style={{ fontSize: `var(--size-${size})` }}>
              Figtree {tokens.size[size]}: Snap a food to see its fibre.
            </span>
          ))}
        </div>
      </Section>

      <Section title="Spacing and radius">
        <div className={styles.row}>
          {Object.entries(tokens.space).map(([name, value]) => (
            <span key={name} className={styles.spaceSample}>
              <span className={styles.spaceBar} style={{ width: value }} />
              {name}·{value}
            </span>
          ))}
        </div>
        <div className={styles.row}>
          {Object.entries(tokens.radius).map(([name, value]) => (
            <span key={name} className={styles.radiusSample} style={{ borderRadius: value }}>
              {name}
            </span>
          ))}
        </div>
      </Section>

      <Section title="Icons">
        <div className={styles.row}>
          {icons.map((name) => (
            <span key={name} className={styles.iconSample} title={name}>
              <Icon name={name} />
            </span>
          ))}
        </div>
      </Section>

      <Section title="Buttons">
        <div className={styles.row}>
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="quiet" icon={<Icon name="camera" size={18} />}>
            Quiet
          </Button>
        </div>
        <div className={styles.row}>
          <IconButton icon="info" label="Info" />
          <IconButton icon="back" label="Back" tone="plain" />
        </div>
      </Section>

      <Section title="Fibre bands and evidence">
        <div className={styles.row}>
          <BandChip band="high" />
          <BandChip band="source" />
          <BandChip band="low" />
        </div>
        <div className={styles.row}>
          <BandChip band="high" score={90} />
          <BandChip band="source" score={37} />
          <BandChip band="low" score={18} />
          <EvidenceBadge level="strong" />
          <EvidenceBadge level="moderate" />
          <EvidenceBadge level="emerging" />
        </div>
      </Section>

      <Section title="Score ring">
        <div className={styles.row}>
          <ScoreRing score={90} />
          <ScoreRing score={37} size={96} />
          <ScoreRing score={4} size={72} />
        </div>
      </Section>

      <Section title="Cards and rows">
        <LifetimeCard stats={{ averageScore: 46, scanCount: 47, byBand: { high: 21, source: 14, low: 12 } }} />
        <LifetimeCard
          stats={{ averageScore: 46, scanCount: 47, byBand: { high: 21, source: 14, low: 12 } }}
          variant="full"
        />
        <ScanRow scan={sampleScan} />
        <div style={{ width: 120 }}>
          <Logo sizes="120px" />
        </div>
      </Section>

      <Section title="Form">
        <TextField label="Food name" hint="Matched against UK food data" placeholder="e.g. lentils" />
      </Section>

      <Section title="On the camera">
        <div className={styles.cameraSample}>
          <div className={styles.row}>
            <StatusPill>Checking your photo…</StatusPill>
            <StatusPill tone="light">Barcode found</StatusPill>
          </div>
          <div className={styles.row}>
            <IconButton icon="keyboard" label="Type the food instead" tone="camera" size={52} />
            <IconButton icon="close" label="Close" tone="camera" />
          </div>
          <Notice title="We couldn't identify that" actions={<Button>Got it</Button>}>
            Point the camera at its barcode instead.
          </Notice>
        </div>
      </Section>
    </div>
  )
}
