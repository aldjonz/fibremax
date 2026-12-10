import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

// ZXing's C++ decoder compiled to WebAssembly. Much better than the pure-JS port on real
// camera frames: small, tilted, sideways or slightly blurred barcodes. The .wasm file is
// served with the app (not from a CDN) and loads once, when the camera screen opens.
prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path),
  },
  fireImmediately: true,
}).catch(() => {}) // a failed preload is retried by the first read

/** Food packaging barcodes. */
const OPTIONS = {
  formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'] as ('EAN13' | 'EAN8' | 'UPCA' | 'UPCE')[],
  tryHarder: true,
  tryRotate: true, // packets held sideways
  tryInvert: false,
  tryDownscale: true,
  maxNumberOfSymbols: 1,
}

/** Returns the barcode in the canvas, or null if there isn't one. */
export async function decodeBarcode(canvas: HTMLCanvasElement): Promise<string | null> {
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context || canvas.width === 0) return null
  const image = context.getImageData(0, 0, canvas.width, canvas.height)
  try {
    const [result] = await readBarcodes(image, OPTIONS)
    return result?.isValid && result.text ? result.text : null
  } catch {
    return null
  }
}

type Source = HTMLVideoElement | ImageBitmap | HTMLCanvasElement

const sizeOf = (source: Source) =>
  source instanceof HTMLVideoElement
    ? { width: source.videoWidth, height: source.videoHeight }
    : { width: source.width, height: source.height }

/**
 * Copies part of `source` into `canvas`. `area` is the share of the frame to keep, centred;
 * `maxSide` caps the copy's long side, so a centre crop keeps full camera detail.
 */
export function drawRegion(source: Source, area: number, maxSide: number, canvas = document.createElement('canvas')) {
  const { width, height } = sizeOf(source)
  const cropW = width * area
  const cropH = height * Math.min(1, area * 1.25)
  const scale = Math.min(1, maxSide / Math.max(cropW, cropH))
  canvas.width = Math.round(cropW * scale)
  canvas.height = Math.round(cropH * scale)
  canvas
    .getContext('2d', { willReadFrequently: true })
    ?.drawImage(source, (width - cropW) / 2, (height - cropH) / 2, cropW, cropH, 0, 0, canvas.width, canvas.height)
  return canvas
}

/**
 * Looks for a barcode where people aim (the middle, at full detail), then in the whole frame.
 * Used for live frames and for photos from the shutter or the photo picker.
 */
export async function findBarcode(source: Source, canvas?: HTMLCanvasElement): Promise<string | null> {
  const { width, height } = sizeOf(source)
  if (!width || !height) return null
  return (
    (await decodeBarcode(drawRegion(source, 0.7, 1600, canvas))) ??
    (await decodeBarcode(drawRegion(source, 1, 1600, canvas)))
  )
}
