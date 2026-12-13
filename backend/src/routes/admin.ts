import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../db/pool.js'
import { generatedMusicianStageNameSchema } from '../validation/auth.js'

const router = Router()
const roleSchema = z.enum(['admin', 'customer', 'musician'])
const accountStatusSchema = z.enum(['active', 'inactive'])
export const userListQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  role: roleSchema.optional(),
  status: accountStatusSchema.optional(),
  page: z.coerce.number().int().min(1).max(10000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(10),
})
const bookingStatusSchema = z.enum(['pending', 'confirmed', 'completed', 'cancelled', 'rejected'])
const userUpdateSchema = z.object({
  firstName: z.string().trim().min(1).max(100).optional(),
  middleName: z.string().trim().max(100).nullable().optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
  email: z.string().trim().email().max(255).optional(),
  contactNumber: z.string().trim().min(7).max(38).nullable().optional(),
  role: roleSchema.optional(),
  accountStatus: accountStatusSchema.optional(),
}).refine((value) => Object.keys(value).length > 0)

router.get('/dashboard', async (_req, res, next) => {
  try {
    const [users, musicians, customers, bookings, pending, statuses, recentBookings, recentUsers] =
      await Promise.all([
        pool.query('SELECT COUNT(*)::int AS count FROM users'),
        pool.query("SELECT COUNT(*)::int AS count FROM users WHERE role = 'musician'"),
        pool.query("SELECT COUNT(*)::int AS count FROM users WHERE role = 'customer'"),
        pool.query('SELECT COUNT(*)::int AS count FROM bookings'),
        pool.query("SELECT COUNT(*)::int AS count FROM bookings WHERE status = 'pending'"),
        pool.query('SELECT status, COUNT(*)::int AS count FROM bookings GROUP BY status ORDER BY status'),
        pool.query(
          `SELECT b.booking_id AS id, b.event_date, b.event_type, b.status,
                  CONCAT_WS(' ', customer.first_name, NULLIF(customer.middle_name, ''), customer.last_name) AS customer_name,
                  COALESCE(profile.stage_name,
                    CONCAT_WS(' ', musician.first_name, NULLIF(musician.middle_name, ''), musician.last_name)) AS musician_name
           FROM bookings b
           JOIN users customer ON customer.user_id = b.customer_id
           JOIN users musician ON musician.user_id = b.musician_id
           LEFT JOIN musician_profiles profile ON profile.user_id = musician.user_id
           ORDER BY b.created_at DESC LIMIT 6`,
        ),
        pool.query(
          `SELECT user_id AS id, first_name, middle_name, last_name, email, role, created_at
           FROM users ORDER BY created_at DESC LIMIT 6`,
        ),
      ])

    res.setHeader('Cache-Control', 'no-store')
    res.json({
      totals: {
        users: users.rows[0].count,
        musicians: musicians.rows[0].count,
        customers: customers.rows[0].count,
        bookings: bookings.rows[0].count,
        pendingBookings: pending.rows[0].count,
      },
      bookingStatuses: statuses.rows,
      recentBookings: recentBookings.rows,
      recentUsers: recentUsers.rows,
    })
  } catch (error) {
    next(error)
  }
})

router.get('/users', async (req, res, next) => {
  const parsed = userListQuerySchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({ message: 'Check the user search and filters, then try again.' })
    return
  }

  const { search, role, status, page, pageSize } = parsed.data
  const values: unknown[] = []
  const conditions: string[] = []
  if (role) {
    values.push(role)
    conditions.push(`u.role = $${values.length}`)
  }
  if (status) {
    values.push(status)
    conditions.push(`u.account_status = $${values.length}`)
  }
  if (search) {
    values.push(`%${search}%`)
    conditions.push(`(CONCAT_WS(' ', u.first_name, NULLIF(u.middle_name, ''), u.last_name) ILIKE $${values.length}
                     OR u.email ILIKE $${values.length} OR COALESCE(u.contact_number, '') ILIKE $${values.length}
                     OR COALESCE(p.stage_name, '') ILIKE $${values.length})`)
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const offset = (page - 1) * pageSize

  try {
    const [count, result] = await Promise.all([
      pool.query(
        `SELECT COUNT(*)::int AS total
         FROM users u
         LEFT JOIN musician_profiles p ON p.user_id = u.user_id
         ${where}`,
        values,
      ),
      pool.query(
        `SELECT u.user_id AS id, u.first_name, u.middle_name, u.last_name, u.email,
                u.contact_number, u.role, u.account_status, u.created_at,
                p.stage_name
         FROM users u
         LEFT JOIN musician_profiles p ON p.user_id = u.user_id
         ${where}
         ORDER BY u.created_at DESC, u.user_id
         LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
        [...values, pageSize, offset],
      ),
    ])
    res.setHeader('Cache-Control', 'no-store')
    res.json({ users: result.rows, total: count.rows[0].total, page, pageSize })
  } catch (error) {
    next(error)
  }
})

router.get('/users/:id', async (req, res, next) => {
  const id = z.string().uuid().safeParse(req.params.id)
  if (!id.success) {
    res.status(400).json({ message: 'Invalid user ID.' })
    return
  }

  try {
    const result = await pool.query(
      `SELECT u.user_id AS id, u.first_name, u.middle_name, u.last_name, u.email,
              u.contact_number, u.role, u.account_status, u.created_at,
              p.profile_image_url,
              p.stage_name, p.bio, COALESCE(p.genres, '{}') AS genres,
              p.city_municipality, p.province, p.starting_price, COALESCE(p.event_types, '{}') AS event_types
       FROM users u
       LEFT JOIN musician_profiles p ON p.user_id = u.user_id
       WHERE u.user_id = $1`,
      [id.data],
    )
    const user = result.rows[0]
    if (!user) {
      res.status(404).json({ message: 'User not found.' })
      return
    }

    res.setHeader('Cache-Control', 'no-store')
    res.json({ user })
  } catch (error) {
    next(error)
  }
})

router.patch('/users/:id', async (req, res, next) => {
  const id = z.string().uuid().safeParse(req.params.id)
  const parsed = userUpdateSchema.safeParse(req.body)
  if (!id.success || !parsed.success) {
    res.status(400).json({ message: 'Provide a valid user ID and at least one valid field.' })
    return
  }

  const input = parsed.data
  if (id.data === req.user?.id && (input.accountStatus === 'inactive' || input.role && input.role !== 'admin')) {
    res.status(400).json({ message: 'You cannot deactivate or change your own administrator account.' })
    return
  }

  const columns: Record<keyof typeof input, string> = {
    firstName: 'first_name',
    middleName: 'middle_name',
    lastName: 'last_name',
    email: 'email',
    contactNumber: 'contact_number',
    role: 'role',
    accountStatus: 'account_status',
  }
  const values: unknown[] = [id.data]
  const assignments = Object.entries(input).map(([key, value]) => {
    values.push(key === 'email' ? String(value).toLowerCase() : key === 'middleName' && value === '' ? null : value)
    return `${columns[key as keyof typeof input]} = $${values.length}`
  })

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await client.query(
      `UPDATE users SET ${assignments.join(', ')}, updated_at = NOW()
       WHERE user_id = $1
       RETURNING user_id AS id, first_name, middle_name, last_name, email,
                 contact_number, role, account_status, created_at`,
      values,
    )
    if (!result.rows[0]) {
      await client.query('ROLLBACK')
      res.status(404).json({ message: 'User not found.' })
      return
    }
    if (input.role === 'musician') {
      const profile = await client.query(
        'SELECT 1 FROM musician_profiles WHERE user_id = $1',
        [id.data],
      )
      if (profile.rowCount === 0) {
        const user = result.rows[0]
        const generatedStageName = [user.first_name, user.middle_name, user.last_name]
          .filter((name): name is string => typeof name === 'string' && name.length > 0)
          .join(' ')
        const stageName = generatedMusicianStageNameSchema.safeParse(generatedStageName)
        if (!stageName.success) {
          await client.query('ROLLBACK')
          res.status(400).json({ message: stageName.error.issues[0]?.message })
          return
        }

        await client.query(
          `INSERT INTO musician_profiles (musician_profile_id, user_id, stage_name)
           VALUES ($1, $2, $3)
           ON CONFLICT (user_id) DO NOTHING`,
          [randomUUID(), id.data, stageName.data],
        )
      }
    }
    await client.query('COMMIT')
    res.json({ user: result.rows[0] })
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

router.get('/musicians', async (req, res, next) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  try {
    const result = await pool.query(
      `SELECT u.user_id AS id, u.first_name, u.middle_name, u.last_name, u.email,
              u.contact_number, u.account_status, u.created_at,
              p.stage_name, p.bio, COALESCE(p.genres, '{}') AS genres,
              p.city_municipality, p.province
       FROM users u
       LEFT JOIN musician_profiles p ON p.user_id = u.user_id
       WHERE u.role = 'musician'
         AND ($1 = '' OR CONCAT_WS(' ', u.first_name, NULLIF(u.middle_name, ''), u.last_name) ILIKE $2 OR u.email ILIKE $2
              OR COALESCE(p.stage_name, '') ILIKE $2 OR COALESCE(p.city_municipality, '') ILIKE $2
              OR COALESCE(p.province, '') ILIKE $2)
       ORDER BY u.created_at DESC LIMIT 100`,
      [search, `%${search}%`],
    )
    res.json({ musicians: result.rows })
  } catch (error) {
    next(error)
  }
})

router.get('/bookings', async (req, res, next) => {
  const status = req.query.status ? bookingStatusSchema.safeParse(req.query.status) : null
  if (status && !status.success) {
    res.status(400).json({ message: 'Invalid booking status filter.' })
    return
  }
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  try {
    const result = await pool.query(
      `SELECT b.booking_id AS id, b.event_date, b.start_time, b.duration,
              b.event_type, b.street, b.barangay, b.city_municipality, b.province,
              b.postal_code, b.event_details, b.status, b.created_at,
              CONCAT_WS(' ', customer.first_name, NULLIF(customer.middle_name, ''), customer.last_name) AS customer_name,
              COALESCE(profile.stage_name,
                CONCAT_WS(' ', musician.first_name, NULLIF(musician.middle_name, ''), musician.last_name)) AS musician_name
       FROM bookings b
       JOIN users customer ON customer.user_id = b.customer_id
       JOIN users musician ON musician.user_id = b.musician_id
       LEFT JOIN musician_profiles profile ON profile.user_id = musician.user_id
       WHERE ($1::text IS NULL OR b.status = $1)
         AND ($2 = '' OR COALESCE(b.event_type, '') ILIKE $3
              OR CONCAT_WS(', ', b.street, b.barangay, b.city_municipality, b.province) ILIKE $3
              OR CONCAT_WS(' ', customer.first_name, NULLIF(customer.middle_name, ''), customer.last_name) ILIKE $3
              OR CONCAT_WS(' ', musician.first_name, NULLIF(musician.middle_name, ''), musician.last_name) ILIKE $3)
       ORDER BY b.created_at DESC LIMIT 100`,
      [status?.success ? status.data : null, search, `%${search}%`],
    )
    res.json({ bookings: result.rows })
  } catch (error) {
    next(error)
  }
})

router.get('/bookings/:id', async (req, res, next) => {
  const id = z.string().uuid().safeParse(req.params.id)
  if (!id.success) {
    res.status(400).json({ message: 'Invalid booking ID.' })
    return
  }
  try {
    const result = await pool.query(
      `SELECT b.booking_id AS id, b.event_date, b.start_time, b.duration,
              b.event_type, b.event_details, b.street, b.barangay,
              b.city_municipality, b.province, b.postal_code, b.status, b.created_at,
              CONCAT_WS(' ', customer.first_name, NULLIF(customer.middle_name, ''), customer.last_name) AS customer_name,
              customer.email AS customer_email,
              COALESCE(profile.stage_name,
                CONCAT_WS(' ', musician.first_name, NULLIF(musician.middle_name, ''), musician.last_name)) AS musician_name,
              musician.email AS musician_email
       FROM bookings b
       JOIN users customer ON customer.user_id = b.customer_id
       JOIN users musician ON musician.user_id = b.musician_id
       LEFT JOIN musician_profiles profile ON profile.user_id = musician.user_id
       WHERE b.booking_id = $1`,
      [id.data],
    )
    if (!result.rows[0]) {
      res.status(404).json({ message: 'Booking not found.' })
      return
    }
    res.json({ booking: result.rows[0] })
  } catch (error) {
    next(error)
  }
})

export default router
