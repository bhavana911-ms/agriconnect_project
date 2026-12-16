// Photo helpers: validate, then shrink big phone photos before upload (faster + fits the 2 MB limit).
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp']

export function validateImage(file) {
  if (!ALLOWED.includes(file.type)) return 'Choose a JPG, PNG or WebP photo.'
  if (file.size > 15 * 1024 * 1024) return 'That photo is too large (max 15 MB).'
  return null
}

export async function resizeImage(file, maxSize = 1200) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff' // PNGs with transparency get a white background
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
  if (!blob) throw new Error('Could not process the photo. Try a different one.')
  return blob
}
