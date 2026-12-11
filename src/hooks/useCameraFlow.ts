import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../lib/api/index.ts'
import { typicalPortion } from '../lib/portions.ts'
import { setZoomDirection } from '../lib/transitions.ts'
import type { DraftItem, FoodMatch, Scan, ScanMethod } from '../lib/types.ts'
import { useRecordFood, useScanBarcode } from './queries.ts'

/** Why a scan couldn't go anywhere; the camera explains each one. */
export type Problem =
  | { name: 'no-match' }
  | { name: 'photo-off' }
  | { name: 'barcode-unknown' }
  | { name: 'no-fibre'; product: string }

type Outcome = Problem | undefined

/** What the camera does with whatever it sees. Each step opens the next screen, or returns a problem. */
export interface CameraFlow {
  /** Where the close button goes. */
  home: string
  noMatchTitle: string
  noMatchHelp: string
  barcode(code: string): Promise<Outcome>
  /** Looks at a photo. Cancellable until it resolves; then call what it returns to act on it. */
  identify(photo: Blob, signal: AbortSignal): Promise<() => Promise<Outcome>>
  typed(food: FoodMatch): Promise<void>
  saving: boolean
}

/** False once the camera has been closed, so a slow check can't open a screen over whatever came next. */
function useStillOpen() {
  const open = useRef(false)
  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
    }
  }, [])
  return open
}

/** Passed to the review screen. */
export interface LogState {
  items: DraftItem[]
  method: ScanMethod
  /** Local URL of the photo just taken; it never leaves this device except for the check. */
  photo?: string
}

/** Scan a snack or plate, then check it on the review screen before logging it. */
export function useMealFlow(): CameraFlow {
  const navigate = useNavigate()
  const stillOpen = useStillOpen()
  const review = useCallback(
    (state: LogState) => {
      if (!stillOpen.current) return
      setZoomDirection('open')
      navigate('/log', { replace: true, viewTransition: true, state })
    },
    [navigate, stillOpen],
  )

  return useMemo(
    () => ({
      home: '/',
      noMatchTitle: "We couldn't spot any food",
      noMatchHelp: "Try again with the whole plate in frame and good light, or type what you're eating.",
      saving: false,

      async barcode(code) {
        const result = await api.findMealBarcode(code)
        if (result.status === 'not_found') return { name: 'barcode-unknown' }
        if (result.status === 'no_fibre') return { name: 'no-fibre', product: result.name }
        review({ items: [result.item], method: 'barcode' })
      },

      async identify(photo, signal) {
        const result = await api.identifyMeal(photo, signal)
        return async () => {
          if (result.status === 'no_match') return { name: 'no-match' }
          if (result.status === 'unavailable') return { name: 'photo-off' }
          review({ items: result.items, method: 'photo', photo: URL.createObjectURL(photo) })
        }
      },

      async typed(food) {
        review({ items: [{ food, label: food.name, ...typicalPortion(food.name) }], method: 'typed' })
      },
    }),
    [review],
  )
}

/** The research path (hidden for now): score one food and show the research on it. */
export function useResearchFlow(): CameraFlow {
  const navigate = useNavigate()
  const stillOpen = useStillOpen()
  const { mutateAsync: scanCode } = useScanBarcode()
  const { mutateAsync: saveFood, isPending: saving } = useRecordFood()
  const showResult = useCallback(
    (scan: Scan) => {
      if (!stillOpen.current) return
      setZoomDirection('open')
      navigate(`/result/${scan.id}`, { replace: true, viewTransition: true })
    },
    [navigate, stillOpen],
  )

  return useMemo(
    () => ({
      home: '/research',
      noMatchTitle: "We couldn't identify that",
      noMatchHelp: "Packaged food like pasta? Point the camera at its barcode and we'll pick it up automatically.",
      saving,

      async barcode(code) {
        const result = await scanCode(code)
        if (result.status === 'not_found') return { name: 'barcode-unknown' }
        if (result.status === 'no_fibre') return { name: 'no-fibre', product: result.name }
        showResult(result.scan)
      },

      async identify(photo, signal) {
        const result = await api.identifyPhoto(photo, signal)
        return async () => {
          if (result.status === 'no_match') return { name: 'no-match' }
          if (result.status === 'unavailable') return { name: 'photo-off' }
          showResult(await saveFood({ food: result.food, method: 'photo' }))
        }
      },

      async typed(food) {
        showResult(await saveFood({ food, method: 'typed' }))
      },
    }),
    [saveFood, saving, scanCode, showResult],
  )
}
