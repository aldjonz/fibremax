import { useResearch } from '../hooks/queries.ts'
import page from '../pages/pages.module.css'
import { EvidenceBadge } from './Chips.tsx'
import styles from './ResearchSection.module.css'

const researchNote = {
  demo: 'Example research cards. Live research from PubMed is coming. Not medical advice.',
  papers: 'The strongest matching PubMed papers on fibre and gut health. Not medical advice.',
  ai: 'AI summary of published papers on PubMed. Check the sources. Not medical advice.',
} as const

/** What published studies say about a food, fibre and gut health. */
export function ResearchSection({ foodName }: { foodName: string }) {
  const research = useResearch(foodName)
  return (
    <>
      <section className={page.stack} aria-labelledby="research-heading">
        <h2 id="research-heading" className={styles.heading}>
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
        ) : research.data.claims.length === 0 ? (
          <p className={page.empty}>We couldn't find any studies on this food and gut health.</p>
        ) : (
          <ul className={page.list}>
            {research.data.claims.map((claim) => (
              <li key={claim.claim} className={styles.claim}>
                <div className={styles.claimTop}>
                  <span className={styles.claimText}>{claim.claim}</span>
                  <EvidenceBadge level={claim.evidence} />
                </div>
                <div className={styles.claimMeta}>
                  <span>{claim.studyType}</span>
                  {claim.sources.map((source) => (
                    <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
                      {source.title}
                    </a>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {research.data?.claims.length !== 0 && <p className={page.muted}>{researchNote[research.data?.kind ?? 'ai']}</p>}
    </>
  )
}
