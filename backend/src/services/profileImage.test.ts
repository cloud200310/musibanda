import assert from 'node:assert/strict'
import { test } from 'node:test'
import sharp from 'sharp'
import { optimizeProfileImage, ProfileImageValidationError } from './profileImage.js'

const sourceFormats = [
  { format: 'jpeg', mimeType: 'image/jpeg' },
  { format: 'png', mimeType: 'image/png' },
  { format: 'webp', mimeType: 'image/webp' },
] as const

async function createImage(format: (typeof sourceFormats)[number]['format']) {
  return sharp({
    create: {
      width: 32,
      height: 24,
      channels: 3,
      background: { r: 32, g: 96, b: 192 },
    },
  }).toFormat(format).toBuffer()
}

test('accepts supported image formats and re-encodes them as WebP', async () => {
  for (const { format, mimeType } of sourceFormats) {
    const result = await optimizeProfileImage(await createImage(format), mimeType)
    assert.equal((await sharp(result).metadata()).format, 'webp')
  }
})

test('rejects unsupported MIME types and files whose contents do not match', async () => {
  await assert.rejects(
    optimizeProfileImage(Buffer.from('not an image'), 'image/gif'),
    (error: unknown) => error instanceof ProfileImageValidationError && error.status === 415,
  )
  await assert.rejects(
    optimizeProfileImage(await createImage('png'), 'image/jpeg'),
    (error: unknown) => error instanceof ProfileImageValidationError && error.status === 415,
  )
})

test('rejects malformed image data', async () => {
  await assert.rejects(
    optimizeProfileImage(Buffer.from('not an image'), 'image/png'),
    (error: unknown) => error instanceof ProfileImageValidationError && error.status === 400,
  )
})
