import type { PhotoResult } from './types.ts'

/** Draws a video frame or image onto a canvas, scaled so its long side is at most `maxSide`. */
export function drawToCanvas(
  source: HTMLVideoElement | ImageBitmap,
  maxSide: number,
  canvas: HTMLCanvasElement = document.createElement('canvas'),
): HTMLCanvasElement {
  const width = source instanceof HTMLVideoElement ? source.videoWidth : source.width
  const height = source instanceof HTMLVideoElement ? source.videoHeight : source.height
  const scale = Math.min(1, maxSide / Math.max(width, height))
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  canvas.getContext('2d', { willReadFrequently: true })?.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

export function canvasToJpeg(canvas: HTMLCanvasElement, quality = 0.8): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not encode photo'))), 'image/jpeg', quality)
  })
}

export type ShotOutcome = { kind: 'barcode'; code: string } | { kind: 'photo'; result: PhotoResult }

/**
 * When someone presses the shutter, look for a barcode in the photo while the
 * photo is being identified. If a barcode turns up, cancel the photo check and
 * use the barcode instead: it gives exact product data.
 */
export async function raceBarcodeAgainstPhoto(options: {
  detectBarcode: () => Promise<string | null>
  identify: (signal: AbortSignal) => Promise<PhotoResult>
}): Promise<ShotOutcome> {
  const controller = new AbortController()
  const identifying = options.identify(controller.signal)
  identifying.catch(() => {}) // a cancelled check must not surface as an unhandled rejection

  const code = await options.detectBarcode().catch(() => null)
  if (code) {
    controller.abort()
    return { kind: 'barcode', code }
  }
  return { kind: 'photo', result: await identifying }
}
