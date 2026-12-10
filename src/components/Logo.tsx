import avif180 from '../assets/logo/drkaran-180.avif'
import avif360 from '../assets/logo/drkaran-360.avif'
import avif540 from '../assets/logo/drkaran-540.avif'
import webp180 from '../assets/logo/drkaran-180.webp'
import webp360 from '../assets/logo/drkaran-360.webp'
import webp540 from '../assets/logo/drkaran-540.webp'
import type { CSSProperties } from 'react'
import styles from './Logo.module.css'

/** Intrinsic size of the trimmed artwork, so the browser reserves space before it loads. */
const WIDTH = 616
const HEIGHT = 902

/**
 * The Fibremax logo: Dr Karan with the brand shapes, transparent background.
 * AVIF where supported (smallest), WebP otherwise; the browser picks the width it needs.
 * Size it with `className` (set a width; height follows).
 */
export function Logo({ className = '', sizes = '170px' }: { className?: string; sizes?: string }) {
  return (
    <picture>
      <source type="image/avif" srcSet={`${avif180} 180w, ${avif360} 360w, ${avif540} 540w`} sizes={sizes} />
      <img
        className={[styles.logo, className].join(' ')}
        src={webp360}
        srcSet={`${webp180} 180w, ${webp360} 360w, ${webp540} 540w`}
        sizes={sizes}
        width={WIDTH}
        height={HEIGHT}
        alt="Fibremax"
        decoding="async"
        fetchPriority="high"
      />
    </picture>
  )
}

const ABOUT_URL = 'https://www.drkaranrajan.com/about'

/**
 * The logo with Dr Karan Rajan's name on its bottom-right corner, highlighted as on his site.
 * The name scales with the logo, so the splash and main-screen versions match as one flies to the other.
 */
export function BrandMark({
  sizes,
  linked = false,
  className = '',
  style,
}: {
  sizes?: string
  /** Link the name to his About page. */
  linked?: boolean
  className?: string
  style?: CSSProperties
}) {
  const name = <span className={styles.highlight}>Dr Karan Rajan</span>
  return (
    <div className={[styles.mark, className].join(' ')} style={style}>
      <Logo sizes={sizes} />
      {linked ? (
        <a className={styles.byline} href={ABOUT_URL} target="_blank" rel="noopener noreferrer">
          {name}
        </a>
      ) : (
        <span className={styles.byline}>{name}</span>
      )}
    </div>
  )
}
