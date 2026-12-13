import { createHash } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { pool } from '../db/pool.js'

export type UserRole = 'admin' | 'customer' | 'musician'
export type AuthenticatedUser = {
  id: string
  firstName: string
  middleName: string | null
  lastName: string
  email: string
  contactNumber: string | null
  role: UserRole
  accountStatus: 'active' | 'inactive'
  profileImageUrl: string | null
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser
    }
  }
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function sessionCookieOptions(
  isProduction = process.env.NODE_ENV === 'production' || process.env.FRONTEND_ORIGIN?.startsWith('https://') === true,
) {
  return {
    httpOnly: true,
    sameSite: isProduction ? 'none' as const : 'lax' as const,
    secure: isProduction,
    path: '/',
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.musibanda_session
  if (typeof token !== 'string' || token.length !== 64) {
    res.status(401).json({ message: 'Please sign in to continue.' })
    return
  }

  try {
    const result = await pool.query(
      `SELECT u.user_id, u.first_name, u.middle_name, u.last_name, u.email,
              u.contact_number, u.role, u.account_status,
              p.profile_image_url
       FROM sessions s
       JOIN users u ON u.user_id = s.user_id
       LEFT JOIN musician_profiles p ON p.user_id = u.user_id
       WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
      [hashSessionToken(token)],
    )
    const row = result.rows[0]
    if (!row || row.account_status !== 'active') {
      res.clearCookie('musibanda_session', sessionCookieOptions())
      res.status(401).json({ message: 'Please sign in to continue.' })
      return
    }

    req.user = {
      id: row.user_id,
      firstName: row.first_name,
      middleName: row.middle_name,
      lastName: row.last_name,
      email: row.email,
      contactNumber: row.contact_number,
      role: row.role,
      accountStatus: row.account_status,
      profileImageUrl: row.profile_image_url,
    }
    next()
  } catch (error) {
    next(error)
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ message: 'Administrator access is required.' })
    return
  }
  next()
}
