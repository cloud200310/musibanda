import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { pool } from '../db/pool.js'
import { optimizeProfileImage, ProfileImageValidationError } from '../services/profileImage.js'

const router = Router()
const maxImageSizeBytes = 5 * 1024 * 1024
const supportedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])

class UnsupportedUploadTypeError extends Error {}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxImageSizeBytes, files: 1, fields: 0 },
  fileFilter: (_req, file, callback) => {
    if (!supportedMimeTypes.has(file.mimetype)) {
      callback(new UnsupportedUploadTypeError('Choose a JPG, PNG, or WebP image.'))
      return
    }
    callback(null, true)
  },
})

router.post('/', (req, res, next) => {
  upload.single('image')(req, res, async (uploadError) => {
    if (uploadError instanceof multer.MulterError) {
      const tooLarge = uploadError.code === 'LIMIT_FILE_SIZE'
      res.status(tooLarge ? 413 : 400).json({
        message: tooLarge ? 'The image must be 5 MB or smaller.' : 'Upload one image using the image field.',
      })
      return
    }
    if (uploadError instanceof UnsupportedUploadTypeError) {
      res.status(415).json({ message: uploadError.message })
      return
    }
    if (uploadError) {
      next(uploadError)
      return
    }

    const user = req.user
    if (!user) {
      res.status(401).json({ message: 'Please sign in to continue.' })
      return
    }
    if (!req.file) {
      res.status(400).json({ message: 'Choose an image to upload.' })
      return
    }
    const uploadDirectory = process.env.UPLOAD_DIR?.trim()
    if (!uploadDirectory && process.env.NODE_ENV === 'production') {
      res.status(503).json({
        message: 'Profile image storage is not configured. Mount a Railway Volume and set UPLOAD_DIR to its mount path (for example, /data).',
      })
      return
    }

    let optimizedImage: Buffer
    try {
      optimizedImage = await optimizeProfileImage(req.file.buffer, req.file.mimetype)
    } catch (error) {
      if (error instanceof ProfileImageValidationError) {
        res.status(error.status).json({ message: error.message })
        return
      }
      next(error)
      return
    }

    const imageDirectory = resolve(uploadDirectory ?? 'uploads', 'profile-images')
    const filename = `${randomUUID()}.webp`
    const imagePath = resolve(imageDirectory, filename)
    const profileImageUrl = `/uploads/profile-images/${filename}`
    let savedImagePath: string | null = null

    try {
      await mkdir(imageDirectory, { recursive: true })
      await writeFile(imagePath, optimizedImage, { flag: 'wx' })
      savedImagePath = imagePath

      const result = user.role === 'musician'
        ? await pool.query(
            `UPDATE musician_profiles
             SET profile_image_url = $2, updated_at = NOW()
             WHERE user_id = $1
             RETURNING user_id`,
            [user.id, profileImageUrl],
          )
        : await pool.query(
            `UPDATE users
             SET profile_image_url = $2, updated_at = NOW()
             WHERE id = $1
             RETURNING id`,
            [user.id, profileImageUrl],
          )

      if (!result.rows[0]) {
        await unlink(imagePath)
        savedImagePath = null
        res.status(404).json({ message: 'Account profile not found.' })
        return
      }

      savedImagePath = null
      res.setHeader('Cache-Control', 'no-store')
      res.json({ profileImageUrl })
    } catch (error) {
      if (savedImagePath) {
        try {
          await unlink(savedImagePath)
        } catch (cleanupError) {
          next(cleanupError)
          return
        }
      }
      next(error)
    }
  })
})

export default router
