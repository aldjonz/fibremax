import { useCallback, useRef, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router'
import { Notice, Sheet, StatusPill, TextField } from '../components/Bits.tsx'
import { Button } from '../components/Button.tsx'
import { Icon } from '../components/Icon.tsx'
import { IconButton } from '../components/IconButton.tsx'
import { ZoomScreen } from '../components/ZoomScreen.tsx'
import { useCamera, useLiveBarcode } from '../hooks/useCamera.ts'
import { useFoodSearch, useRecordFood, useScanBarcode } from '../hooks/queries.ts'
import { api, isDemoMode } from '../lib/api/index.ts'
import { findBarcode } from '../lib/barcode.ts'
import { setZoomDirection } from '../lib/transitions.ts'
import { canvasToJpeg, drawToCanvas, raceBarcodeAgainstPhoto } from '../lib/scanFlow.ts'
import type { FoodMatch, Scan } from '../lib/types.ts'
import styles from './CameraPage.module.css'

type Phase =
  | { name: 'aiming' }
  | { name: 'checking-photo' }
  | { name: 'barcode-found' }
  | { name: 'no-match' }
  | { name: 'photo-off' }
  | { name: 'barcode-unknown' }
  | { name: 'no-fibre'; product: string }
  | { name: 'error' }

/** Photo long side sent for identification; small keeps uploads fast. */
const PHOTO_MAX_SIDE = 768

/** Zooms out of the Scan button, and back into it when closed. */
export function CameraPage() {
  return (
    <ZoomScreen className={styles.zoom}>
      <CameraScreen />
    </ZoomScreen>
  )
}

function CameraScreen() {
  const navigate = useNavigate()
  const videoRef = useRef<HTMLVideoElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const camera = useCamera(videoRef)
  const scanBarcode = useScanBarcode()
  const recordFood = useRecordFood()
  const [phase, setPhase] = useState<Phase>({ name: 'aiming' })
  const [typing, setTyping] = useState(false)

  const isLive = camera === 'live'
  const busy = phase.name === 'checking-photo' || phase.name === 'barcode-found'

  const showResult = useCallback(
    (scan: Scan) => {
      setZoomDirection('open')
      navigate(`/result/${scan.id}`, { replace: true, viewTransition: true })
    },
    [navigate],
  )
  const { mutateAsync: scanCode } = scanBarcode
  const { mutateAsync: saveFood } = recordFood

  const handleBarcode = useCallback(
    async (code: string) => {
      setPhase({ name: 'barcode-found' })
      try {
        const result = await scanCode(code)
        if (result.status === 'found') {
          showResult(result.scan)
        } else if (result.status === 'no_fibre') {
          setPhase({ name: 'no-fibre', product: result.name })
        } else {
          setPhase({ name: 'barcode-unknown' })
        }
      } catch {
        setPhase({ name: 'error' })
      }
    },
    [scanCode, showResult],
  )

  const scanning = isLive && phase.name === 'aiming' && !typing
  useLiveBarcode(videoRef, scanning, handleBarcode)


  /** Shutter or chosen photo: check for a barcode while identifying the food. */
  const checkImage = useCallback(
    async (source: HTMLVideoElement | ImageBitmap) => {
      setPhase({ name: 'checking-photo' })
      try {
        const photo = await canvasToJpeg(drawToCanvas(source, PHOTO_MAX_SIDE))
        const outcome = await raceBarcodeAgainstPhoto({
          detectBarcode: () => findBarcode(source),
          identify: (signal) => api.identifyPhoto(photo, signal),
        })
        if (outcome.kind === 'barcode') return handleBarcode(outcome.code)
        if (outcome.result.status === 'no_match') return setPhase({ name: 'no-match' })
        if (outcome.result.status === 'unavailable') return setPhase({ name: 'photo-off' })
        showResult(await saveFood({ food: outcome.result.food, method: 'photo' }))
      } catch {
        setPhase({ name: 'error' })
      }
    },
    [handleBarcode, saveFood, showResult],
  )

  const onShutter = () => {
    if (busy) return
    if (isLive && videoRef.current) checkImage(videoRef.current)
    else fileRef.current?.click()
  }

  const onFileChosen = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      checkImage(await createImageBitmap(file))
    } catch {
      setPhase({ name: 'error' })
    }
  }

  const chooseFood = (food: FoodMatch) =>
    saveFood({ food, method: 'typed' }).then(showResult, () => {
      setTyping(false)
      setPhase({ name: 'error' })
    })

  const resume = () => setPhase({ name: 'aiming' })
  const openTyping = () => setTyping(true)

  return (
    <div className={styles.camera}>
      <video ref={videoRef} className={styles.video} playsInline muted aria-hidden="true" />
      <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={onFileChosen} />

      <div className={styles.topBar}>
        <IconButton icon="close" label="Close scanner" tone="camera" to="/" />
      </div>

      <div className={styles.viewfinder}>
        {camera === 'denied' || camera === 'unavailable' ? (
          <div className={styles.fallback}>
            <Icon name="image" size={32} />
            <p className={styles.fallbackTitle}>
              {camera === 'denied' ? 'Camera access is off' : "Camera isn't available"}
            </p>
            <p className={styles.fallbackBody}>
              {camera === 'denied'
                ? 'Allow camera access in your browser settings, or choose a photo instead.'
                : 'Choose a photo of a food or its barcode instead.'}
            </p>
          </div>
        ) : (
          <div className={styles.reticle} aria-hidden="true">
            <span className={styles.cornerTl} />
            <span className={styles.cornerTr} />
            <span className={styles.cornerBl} />
            <span className={styles.cornerBr} />
          </div>
        )}

      </div>

      <div className={styles.notices}>
        {phase.name === 'no-match' && (
          <Notice
            title="We couldn't identify that"
            actions={
              <>
                <Button onClick={resume}>Got it</Button>
                <Button variant="secondary" onClick={openTyping}>
                  Type it
                </Button>
              </>
            }
          >
            Packaged food like pasta? Point the camera at its barcode and we'll pick it up automatically.
          </Notice>
        )}
        {phase.name === 'photo-off' && (
          <Notice
            title="Photo recognition is off for now"
            actions={
              <>
                <Button onClick={openTyping}>Type the food</Button>
                <Button variant="secondary" onClick={resume}>
                  Got it
                </Button>
              </>
            }
          >
            Point the camera at a barcode, or type what the food is.
          </Notice>
        )}
        {phase.name === 'barcode-unknown' && (
          <Notice
            title="We don't know this barcode yet"
            actions={
              <>
                <Button onClick={openTyping}>Type the food</Button>
                <Button variant="secondary" onClick={resume}>
                  Try again
                </Button>
              </>
            }
          >
            It isn't in Open Food Facts. Type what it is and we'll look up its fibre.
          </Notice>
        )}
        {phase.name === 'no-fibre' && (
          <Notice
            title="No fibre info for this product"
            actions={
              <>
                <Button onClick={openTyping}>Type the food</Button>
                <Button variant="secondary" onClick={resume}>
                  Try again
                </Button>
              </>
            }
          >
            We found {phase.product}, but its label data has no fibre figure.
          </Notice>
        )}
        {phase.name === 'error' && (
          <Notice title="Something went wrong" tone="danger" actions={<Button onClick={resume}>Try again</Button>}>
            Check your connection and try again.
          </Notice>
        )}
      </div>

      <div className={styles.bottom}>
        <div className={styles.prompt} aria-live="polite">
          {phase.name === 'aiming' && camera === 'starting' && <StatusPill>Starting camera…</StatusPill>}
          {phase.name === 'aiming' && isLive && <p className={styles.hint}>Make sure all the food or barcode is in frame</p>}
          {phase.name === 'checking-photo' && <StatusPill>Checking your photo…</StatusPill>}
          {phase.name === 'barcode-found' && <StatusPill tone="light">Barcode found · getting fibre info</StatusPill>}
        </div>

        <div className={styles.controls}>
        <div className={styles.side}>
          <IconButton icon="keyboard" label="Type the food instead" tone="camera" size={52} onClick={openTyping} />
        </div>
        <button
          type="button"
          className={styles.shutter}
          onClick={onShutter}
          disabled={busy || camera === 'starting'}
          aria-label={isLive ? 'Take photo' : 'Choose a photo'}
        >
          <span className={styles.shutterInner} />
        </button>
        <div className={styles.side} aria-hidden="true" />
        </div>
      </div>

      {typing && <TypeFoodSheet onClose={() => setTyping(false)} onChoose={chooseFood} saving={recordFood.isPending} />}
    </div>
  )
}

function TypeFoodSheet({
  onClose,
  onChoose,
  saving,
}: {
  onClose: () => void
  onChoose: (food: FoodMatch) => void
  saving: boolean
}) {
  const [query, setQuery] = useState('')
  const search = useFoodSearch(query)
  const matches = search.data ?? []
  const hasQuery = query.trim().length > 0

  return (
    <Sheet
      title="Type the food"
      onClose={onClose}
      fixedHeight
      headerAction={(close) => (
        <Button variant="quiet" icon={<Icon name="camera" size={18} />} onClick={close}>
          Camera
        </Button>
      )}
    >
      {/* Suggestions sit above the input, best match nearest to it, so nothing jumps as you type. */}
      <div className={styles.results}>
        {!hasQuery && <p className={styles.resultsNote}>Start typing a food, like lentils, pasta or apple.</p>}
        {hasQuery && matches.length === 0 && !search.isFetching && (
          <p className={styles.noMatches}>No match yet. Try a simpler name, like "lentils".</p>
        )}
        {matches.length > 0 && (
          <ul className={styles.matches} aria-label="Matching foods">
            {matches.map((food) => (
              <li key={food.id}>
                <button type="button" className={styles.match} onClick={() => onChoose(food)} disabled={saving}>
                  {food.name}
                  <Icon name="chevron" size={18} strokeWidth={2} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <TextField
        label="Food name"
        hint={isDemoMode ? 'Demo food list for now; UK food data is coming' : 'Matched against UK food data'}
        type="search"
        autoComplete="off"
        placeholder="e.g. lentils, pasta, apple"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
    </Sheet>
  )
}
