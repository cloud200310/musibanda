import sharp, { type Metadata } from 'sharp'

const imageFormatByMimeType: Record<string, string> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export class ProfileImageValidationError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 415,
  ) {
    super(message)
    this.name = 'ProfileImageValidationError'
  }
}

export async function optimizeProfileImage(buffer: Buffer, mimeType: string): Promise<Buffer> {
  const expectedFormat = imageFormatByMimeType[mimeType]
  if (!expectedFormat) {
    throw new ProfileImageValidationError('Choose a JPG, PNG, or WebP image.', 415)
  }

  let metadata: Metadata
  try {
    metadata = await sharp(buffer, { failOn: 'error', limitInputPixels: 40_000_000 }).metadata()
  } catch (error) {
    if (error instanceof Error) {
      throw new ProfileImageValidationError('The selected file is not a valid image.', 400)
    }
    throw error
  }

  if (metadata.format !== expectedFormat) {
    throw new ProfileImageValidationError('The selected file contents do not match its image type.', 415)
  }

  try {
    return await sharp(buffer, { failOn: 'error', limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer()
  } catch (error) {
    if (error instanceof Error) {
      throw new ProfileImageValidationError('The selected image could not be processed.', 400)
    }
    throw error
  }
}
