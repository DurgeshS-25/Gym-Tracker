// Turn whatever the camera / photo picker gives us into a small JPEG for upload.
//
//   1. Decode the image. If the browser can't (iPhone HEIC on desktop Chrome),
//      lazy-load a HEIC decoder and try again. It's ~1 MB, so it's only
//      downloaded when actually needed.
//   2. Draw it onto a canvas, scaled so the longest side is at most 1600px.
//      Browsers apply the EXIF rotation when drawing, so photos aren't sideways.
//   3. Export as JPEG at quality 0.8 (typically 200–500 KB).
//
// Re-encoding also strips EXIF metadata, including GPS location.

const MAX_SIDE = 1600
const QUALITY = 0.8
const MAX_BYTES = 4.5 * 1024 * 1024 // stay under the bucket's 5 MB limit

export class PhotoError extends Error {}

export type PreparedPhoto = {
  blob: Blob // always image/jpeg
  width: number
  height: number
}

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  if (!file.type.startsWith('image/') && !isHeic(file)) {
    throw new PhotoError('That file isn’t a photo. Pick an image.')
  }

  const img = await decode(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
  const width = Math.round(img.naturalWidth * scale)
  const height = Math.round(img.naturalHeight * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new PhotoError('Your browser couldn’t process the photo.')
  ctx.drawImage(img, 0, 0, width, height)

  let blob = await toJpeg(canvas, QUALITY)
  if (blob.size > MAX_BYTES) blob = await toJpeg(canvas, 0.6)
  if (blob.size > MAX_BYTES) throw new PhotoError('Photo is too large even after compressing.')

  return { blob, width, height }
}

function isHeic(file: File): boolean {
  return /image\/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name)
}

async function decode(file: File): Promise<HTMLImageElement> {
  try {
    return await loadImage(file)
  } catch {
    if (!isHeic(file)) throw new PhotoError('Couldn’t read that photo. Try another one.')
  }

  // Browser can't show HEIC natively: convert it to JPEG first.
  try {
    const { default: heic2any } = await import('heic2any')
    const out = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 })
    return await loadImage(Array.isArray(out) ? out[0] : out)
  } catch {
    throw new PhotoError('Couldn’t read that HEIC photo. Try taking it with the camera button instead.')
  }
}

function loadImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('decode failed'))
    }
    img.src = url
  })
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new PhotoError('Couldn’t compress the photo.'))),
      'image/jpeg',
      quality,
    )
  })
}
