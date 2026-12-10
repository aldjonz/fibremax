import { describe, expect, it, vi } from 'vitest'
import { raceBarcodeAgainstPhoto } from './scanFlow.ts'
import type { PhotoResult } from './types.ts'

const oats: PhotoResult = {
  status: 'match',
  food: { id: '1', name: 'Porridge oats', fibrePer100g: 9, source: 'test' },
}

function slowIdentify() {
  let seenSignal: AbortSignal | undefined
  const identify = vi.fn((signal: AbortSignal) => {
    seenSignal = signal
    return new Promise<PhotoResult>((resolve, reject) => {
      const timer = setTimeout(() => resolve(oats), 50)
      signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(new DOMException('Aborted', 'AbortError'))
      })
    })
  })
  return { identify, signal: () => seenSignal }
}

describe('raceBarcodeAgainstPhoto', () => {
  it('uses the barcode and cancels the photo check when a barcode is found', async () => {
    const { identify, signal } = slowIdentify()
    const outcome = await raceBarcodeAgainstPhoto({ detectBarcode: async () => '5000157024671', identify })

    expect(outcome).toEqual({ kind: 'barcode', code: '5000157024671' })
    expect(identify).toHaveBeenCalledOnce()
    expect(signal()?.aborted).toBe(true)
  })

  it('starts the photo check before barcode detection finishes', async () => {
    const { identify } = slowIdentify()
    let identifyStartedFirst = false
    await raceBarcodeAgainstPhoto({
      detectBarcode: async () => {
        identifyStartedFirst = identify.mock.calls.length === 1
        return null
      },
      identify,
    })
    expect(identifyStartedFirst).toBe(true)
  })

  it('returns the photo result when there is no barcode', async () => {
    const { identify, signal } = slowIdentify()
    const outcome = await raceBarcodeAgainstPhoto({ detectBarcode: async () => null, identify })

    expect(outcome).toEqual({ kind: 'photo', result: oats })
    expect(signal()?.aborted).toBe(false)
  })

  it('falls back to the photo if barcode detection fails', async () => {
    const { identify } = slowIdentify()
    const outcome = await raceBarcodeAgainstPhoto({
      detectBarcode: async () => {
        throw new Error('decoder crashed')
      },
      identify,
    })
    expect(outcome.kind).toBe('photo')
  })
})
