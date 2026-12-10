// Dev-only helper: draws EAN-13 barcodes the way a phone or laptop camera sees them
// (small in frame, tilted, blurred, unevenly lit, JPEG-compressed) to measure decoders.
// Not imported by the app.

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const G = L.map((c) => [...c].map((b) => (b === '0' ? '1' : '0')).reverse().join(''))
const R = L.map((c) => [...c].map((b) => (b === '0' ? '1' : '0')).join(''))
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']

export function ean13Bits(code: string): string {
  const d = [...code].map(Number)
  let bits = '101'
  for (let i = 1; i <= 6; i++) bits += (PARITY[d[0]][i - 1] === 'L' ? L : G)[d[i]]
  bits += '01010'
  for (let i = 7; i <= 12; i++) bits += R[d[i]]
  return bits + '101'
}

export interface Shot {
  /** Barcode width as a share of the frame width. */
  size: number
  /** Degrees. */
  tilt: number
  /** Pixels of blur at 1280 wide. */
  blur: number
  /** 0 to 1: how dark one side of the frame is. */
  shadow: number
  jpegQuality: number
}

/** A camera-like frame (1280x720 by default) with a barcode on a packet, returned as a canvas. */
export async function cameraFrame(code: string, shot: Shot, frameWidth = 1280): Promise<HTMLCanvasElement> {
  const bits = ean13Bits(code)
  const k = frameWidth / 1280
  const frame = document.createElement('canvas')
  frame.width = frameWidth
  frame.height = Math.round(720 * k)
  const x = frame.getContext('2d')!
  x.scale(k, k) // draw the same scene with more pixels
  x.fillStyle = '#7a6a55' // table
  x.fillRect(0, 0, 1280, 720)

  const width = 1280 * shot.size
  const module = width / (bits.length + 22)
  const height = width * 0.6
  x.save()
  x.translate(640 + 40, 360 - 20)
  x.rotate((shot.tilt * Math.PI) / 180)
  x.fillStyle = '#e8d9b0' // packet
  x.fillRect(-width * 0.9, -height * 1.1, width * 1.8, height * 2.2)
  x.fillStyle = '#ffffff' // label
  x.fillRect(-width / 2, -height / 2, width, height * 1.15)
  x.fillStyle = '#111111'
  // Draw each run of dark modules as one bar with exact (fractional) width, as print does.
  for (const run of bits.matchAll(/1+/g)) {
    x.fillRect(-width / 2 + (run.index! + 11) * module, -height / 2 + module * 3, run[0].length * module, height * 0.85)
  }
  x.font = `${Math.round(module * 7)}px sans-serif`
  x.fillText(code, -width / 2 + 11 * module, height * 0.55)
  x.restore()

  if (shot.shadow > 0) {
    const g = x.createLinearGradient(0, 0, 1280, 0)
    g.addColorStop(0, `rgba(0,0,0,${shot.shadow})`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    x.fillStyle = g
    x.fillRect(0, 0, 1280, 720)
  }

  const out = document.createElement('canvas')
  out.width = frameWidth
  out.height = Math.round(720 * k)
  const o = out.getContext('2d', { willReadFrequently: true })!
  o.filter = shot.blur > 0 ? `blur(${shot.blur * k}px)` : 'none'
  o.drawImage(frame, 0, 0)

  const blob = await new Promise<Blob>((resolve) => out.toBlob((b) => resolve(b!), 'image/jpeg', shot.jpegQuality))
  const bitmap = await createImageBitmap(blob)
  const final = document.createElement('canvas')
  final.width = out.width
  final.height = out.height
  final.getContext('2d', { willReadFrequently: true })!.drawImage(bitmap, 0, 0)
  return final
}

/** A spread of everyday conditions, from easy to hard. */
export function shotMatrix(): Shot[] {
  const shots: Shot[] = []
  for (const size of [0.5, 0.3, 0.2])
    for (const tilt of [0, 8, 20, 90])
      for (const blur of [0, 1.5, 3])
        shots.push({ size, tilt, blur, shadow: tilt === 8 ? 0.5 : 0, jpegQuality: 0.7 })
  return shots
}
