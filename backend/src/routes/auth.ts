import { randomBytes, randomUUID } from 'node:crypto'
import { Router, type Response } from 'express'
import bcrypt from 'bcryptjs'
import { rateLimit } from 'express-rate-limit'
import { pool } from '../db/pool.js'
import {
  hashSessionToken,
  requireAuth,
  sessionCookieOptions,
} from '../middleware/auth.js'
import {
  changePasswordSchema,
  generatedMusicianStageNameSchema,
  loginSchema,
  profileSchema,
  registerSchema,
} from '../validation/auth.js'

const router = Router()
const registrationSessionLifetimeMs = 7 * 24 * 60 * 60 * 1000
const rememberedSessionLifetimeMs = 30 * 24 * 60 * 60 * 1000
const sessionLifetimeMs = 8 * 60 * 60 * 1000
const dummyPasswordHash = bcrypt.hash(randomBytes(32).toString('hex'), 12)
const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Email or password is incorrect.' },
})
const passwordChangeRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many password change attempts. Try again later.' },
})

function setSessionCookie(res: Response, token: string, maxAge?: number) {
  res.cookie('musibanda_session', token, { ...sessionCookieOptions(), ...(maxAge ? { maxAge } : {}) })
}

function serializeUser(user: Record<string, unknown>) {
  return {
    id: user.user_id,
    firstName: user.first_name,
    middleName: user.middle_name,
    lastName: user.last_name,
    email: user.email,
    contactNumber: user.contact_number,
    role: user.role,
    accountStatus: user.account_status,
    profileImageUrl: user.profile_image_url ?? null,
  }
}

router.post('/register', async (req, res, next) => {
  const parsed = registerSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Please check your details.' })
    return
  }

  const input = parsed.data
  const generatedStageName = [input.firstName, input.lastName].join(' ')
  if (input.role === 'musician') {
    const stageName = generatedMusicianStageNameSchema.safeParse(generatedStageName)
    if (!stageName.success) {
      res.status(400).json({ message: stageName.error.issues[0]?.message })
      return
    }
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const passwordHash = await bcrypt.hash(input.password, 12)
    const userId = randomUUID()
    const userResult = await client.query(
      `INSERT INTO users (
         user_id, first_name, middle_name, last_name, email, password_hash, contact_number, role
       )
       VALUES ($1, $2, NULLIF($3, ''), $4, LOWER($5), $6, $7, $8)
       RETURNING user_id, first_name, middle_name, last_name, email, contact_number, role,
                 account_status, NULL::text AS profile_image_url`,
      [
        userId,
        input.firstName,
        input.middleName,
        input.lastName,
        input.email,
        passwordHash,
        input.contactNumber,
        input.role,
      ],
    )

    if (input.role === 'musician') {
      await client.query(
        `INSERT INTO musician_profiles (musician_profile_id, user_id, stage_name)
         VALUES ($1, $2, $3)`,
        [randomUUID(), userId, generatedStageName],
      )
    }

    const expiresAt = new Date(Date.now() + registrationSessionLifetimeMs)
    const token = randomBytes(32).toString('hex')
    await client.query('DELETE FROM sessions WHERE expires_at <= NOW()')
    await client.query(
      'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
      [hashSessionToken(token), userId, expiresAt],
    )
    await client.query('COMMIT')
    setSessionCookie(res, token, registrationSessionLifetimeMs)
    res.status(201).json({ user: serializeUser(userResult.rows[0]) })
  } catch (error) {
    await client.query('ROLLBACK')
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
      res.status(409).json({ message: 'An account with this email already exists.' })
      return
    }
    next(error)
  } finally {
    client.release()
  }
})

router.post('/login', loginRateLimit, async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Enter a valid email address and password.' })
    return
  }

  try {
    const result = await pool.query(
      `SELECT u.user_id, u.first_name, u.middle_name, u.last_name, u.email,
              u.contact_number, u.role, u.password_hash, u.account_status,
              p.profile_image_url
       FROM users u
       LEFT JOIN musician_profiles p ON p.user_id = u.user_id
       WHERE LOWER(u.email) = LOWER($1)`,
      [parsed.data.email],
    )
    const user = result.rows[0]
    const storedHash = user?.password_hash ?? await dummyPasswordHash
    const validPassword = await bcrypt.compare(parsed.data.password, storedHash)
    if (!user || !validPassword || user.account_status !== 'active') {
      res.status(401).json({ message: 'Email or password is incorrect.' })
      return
    }

    const lifetime = parsed.data.rememberMe ? rememberedSessionLifetimeMs : sessionLifetimeMs
    const expiresAt = new Date(Date.now() + lifetime)
    const token = randomBytes(32).toString('hex')
    await pool.query('DELETE FROM sessions WHERE expires_at <= NOW()')
    await pool.query(
      'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
      [hashSessionToken(token), user.user_id, expiresAt],
    )
    setSessionCookie(res, token, parsed.data.rememberMe ? rememberedSessionLifetimeMs : undefined)
    res.json({ user: serializeUser(user) })
  } catch (error) {
    next(error)
  }
})

router.patch('/profile', requireAuth, async (req, res, next) => {
  const parsed = profileSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Check your profile details and try again.' })
    return
  }

  try {
    const result = await pool.query(
      `UPDATE users
       SET first_name = $2, middle_name = NULLIF($3, ''), last_name = $4,
           contact_number = $5, updated_at = NOW()
       WHERE user_id = $1 AND account_status = 'active'
       RETURNING user_id, first_name, middle_name, last_name, email, contact_number,
                 role, account_status`,
      [
        req.user?.id,
        parsed.data.firstName,
        parsed.data.middleName ?? '',
        parsed.data.lastName,
        parsed.data.contactNumber,
      ],
    )
    const user = result.rows[0]
    if (!user) {
      res.status(404).json({ message: 'Account not found.' })
      return
    }
    res.setHeader('Cache-Control', 'no-store')
    res.json({
      user: {
        ...serializeUser(user),
        profileImageUrl: req.user?.profileImageUrl ?? null,
      },
    })
  } catch (error) {
    next(error)
  }
})

router.post('/change-password', requireAuth, passwordChangeRateLimit, async (req, res, next) => {
  const parsed = changePasswordSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Check the password details and try again.' })
    return
  }

  const userId = req.user?.id
  const sessionToken = req.cookies?.musibanda_session
  if (!userId || typeof sessionToken !== 'string' || sessionToken.length !== 64) {
    res.status(401).json({ message: 'Please sign in to continue.' })
    return
  }
  const sessionTokenHash = hashSessionToken(sessionToken)

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await client.query(
      "SELECT password_hash FROM users WHERE user_id = $1 AND account_status = 'active' FOR UPDATE",
      [userId],
    )
    const user = result.rows[0]
    if (!user || !(await bcrypt.compare(parsed.data.currentPassword, user.password_hash))) {
      await client.query('ROLLBACK')
      res.status(400).json({ message: 'Current password is incorrect.' })
      return
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12)
    await client.query(
      'UPDATE users SET password_hash = $2, updated_at = NOW() WHERE user_id = $1',
      [userId, passwordHash],
    )
    await client.query(
      'DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2',
      [userId, sessionTokenHash],
    )
    await client.query('COMMIT')
    res.setHeader('Cache-Control', 'no-store')
    res.json({ message: 'Password changed successfully.' })
  } catch (error) {
    await client.query('ROLLBACK')
    next(error)
  } finally {
    client.release()
  }
})

router.get('/me', requireAuth, (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.json({ user: req.user })
})

router.post('/logout', async (req, res, next) => {
  const token = req.cookies?.musibanda_session
  try {
    if (typeof token === 'string' && token.length === 64) {
      await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashSessionToken(token)])
    }
    res.clearCookie('musibanda_session', sessionCookieOptions())
    res.status(204).end()
  } catch (error) {
    next(error)
  }
})

export default router
