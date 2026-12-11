import { useCallback, useRef, useState, type ChangeEvent } from 'react'
import { useLocation } from 'react-router'
import { Notice, StatusPill } from '../components/Bits.tsx'
import { Button } from '../components/Button.tsx'
import { FoodSearchSheet } from '../components/FoodSearchSheet.tsx'
import { Icon } from '../components/Icon.tsx'
import { IconButton } from '../components/IconButton.tsx'
import { ZoomScreen } from '../components/ZoomScreen.tsx'
import { useCamera, useLiveBarcode, type CameraRefusal } from '../hooks/useCamera.ts'
import { useMealFlow, useResearchFlow, type CameraFlow, type Problem } from '../hooks/useCameraFlow.ts'
import { findBarcode } from '../lib/barcode.ts'
import { canvasToJpeg, drawToCanvas, raceBarcodeAgainstPhoto } from '../lib/scanFlow.ts'
import type { FoodMatch } from '../lib/types.ts'
import styles from './CameraPage.module.css'

type Phase = { name: 'aiming' } | { name: 'checking-photo' } | { name: 'barcode-found' } | { name: 'error' } | Problem

const refusalHelp: Record<CameraRefusal, string> = {
  ask: 'Fibremax uses your camera to see your food. You can also choose a photo below.',
  site: 'Your browser is blocking it. Tap the icon next to the web address, allow the camera, then try again.',
  phone: "Your phone is blocking it. In your phone's settings, find your browser's app, allow the camera, then try again.",
}

/** Photo long side sent for identification; small keeps uploads fast. */
const PHOTO_MAX_SIDE = 768

/** Scan a snack or plate to log it. Zooms out of the Scan button, and back into it when closed. */
export function CameraPage() {
  const flow = useMealFlow()
  return (
    <ZoomScreen className={styles.zoom}>
      <CameraScreen flow={flow} />
    </ZoomScreen>
  )
}

/** Scan a single food for its score and research. Part of the research path, hidden for now. */
export function ResearchCameraPage() {
  const flow = useResearchFlow()
  return (
    <ZoomScreen className={styles.zoom}>
      <CameraScreen flow={flow} />
    </ZoomScreen>
  )
}

function CameraScreen({ flow }: { flow: CameraFlow }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const { state: camera, refusal, retry } = useCamera(videoRef)
  // Closing goes back to the tab the Scan button was on.
  const openedFrom = (useLocation().state as { from?: string } | null)?.from ?? flow.home
  const [phase, setPhase] = useState<Phase>({ name: 'aiming' })
  const [typing, setTyping] = useState(false)

  const isLive = camera === 'live'
  const busy = phase.name === 'checking-photo' || phase.name === 'barcode-found'

  const handleBarcode = useCallback(
    async (code: string) => {
      setPhase({ name: 'barcode-found' })
      try {
        const problem = await flow.barcode(code)
        if (problem) setPhase(problem)
      } catch {
        setPhase({ name: 'error' })
      }
    },
    [flow],
  )

  const scanning = isLive && phase.name === 'aiming' && !typing
  useLiveBarcode(videoRef, scanning, handleBarcode)

  /** Shutter or chosen photo: check for a barcode while identifying the food in it. */
  const checkImage = useCallback(
    async (source: HTMLVideoElement | ImageBitmap) => {
      setPhase({ name: 'checking-photo' })
      try {
        const photo = await canvasToJpeg(drawToCanvas(source, PHOTO_MAX_SIDE))
        const outcome = await raceBarcodeAgainstPhoto({
          detectBarcode: () => findBarcode(source),
          identify: (signal) => flow.identify(photo, signal),
        })
        if (outcome.kind === 'barcode') return handleBarcode(outcome.code)
        const problem = await outcome.result()
        if (problem) setPhase(problem)
      } catch {
        setPhase({ name: 'error' })
      }
    },
    [flow, handleBarcode],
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
    flow.typed(food).catch(() => {
      setTyping(false)
      setPhase({ name: 'error' })
    })

  const resume = () => setPhase({ name: 'aiming' })
  const openTyping = () => setTyping(true)

  return (
    <div className={styles.camera}>
      <video ref={videoRef} className={styles.video} playsInline muted aria-hidden="true" />
      {/* With the camera refused, this opens the photo library: the phone's own camera would ask
          for permission again, and a yes there wouldn't turn this one on. */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture={camera === 'denied' ? undefined : 'environment'}
        hidden
        onChange={onFileChosen}
      />

      <div className={styles.topBar}>
        <IconButton icon="close" label="Close scanner" tone="camera" to={openedFrom} />
      </div>

      <div className={styles.viewfinder}>
        {camera === 'denied' || camera === 'unavailable' ? (
          <div className={styles.fallback}>
            <Icon name="image" size={32} />
            <p className={styles.fallbackTitle}>{camera === 'denied' ? 'Camera access is off' : "Camera isn't available"}</p>
            <p className={styles.fallbackBody}>
              {camera === 'denied'
                ? refusalHelp[refusal]
                : retry
                  ? 'Another app may be using it. You can also choose a photo below.'
                  : "This browser can't use it. Choose a photo below, or open Fibremax in Chrome or Safari."}
            </p>
            {retry && <Button onClick={retry}>{camera === 'denied' && refusal === 'ask' ? 'Turn on camera' : 'Try again'}</Button>}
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
            title={flow.noMatchTitle}
            actions={
              <>
                <Button onClick={resume}>Got it</Button>
                <Button variant="secondary" onClick={openTyping}>
                  Type it
                </Button>
              </>
            }
          >
            {flow.noMatchHelp}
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

      {typing && (
        <FoodSearchSheet
          title="Type the food"
          closeLabel="Camera"
          closeIcon={<Icon name="camera" size={18} />}
          onClose={() => setTyping(false)}
          onChoose={chooseFood}
          saving={flow.saving}
        />
      )}
    </div>
  )
}
