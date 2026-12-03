import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../db/pool.js'
import { notifyBookingUser } from '../services/bookingNotifications.js'

const router = Router()
const roleSchema = z.enum(['admin', 'customer', 'musician'])
export const userListQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  role: roleSchema.optional(),
  status: z.enum(['active', 'inactive']).optional(),
  page: z.coerce.number().int().min(1).max(10000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(10),
})
const bookingStatusSchema = z.enum(['pending', 'accepted', 'awaiting_payment', 'confirmed', 'completed', 'cancelled', 'rejected'])
const paymentVerificationSchema = z.object({ status: z.enum(['paid', 'failed']) })
const userUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(254).optional(),
  phone: z.string().trim().min(7).max(30).optional(),
  role: roleSchema.optional(),
  isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0)
const notificationUpdateSchema = z.object({ isRead: z.boolean() })

router.get('/dashboard', async (_req, res, next) => {
  try {
    const [users, musicians, customers, bookings, pending, payments, statuses, recentBookings, recentUsers] =
      await Promise.all([
        pool.query('SELECT COUNT(*)::int AS count FROM users'),
        pool.query("SELECT COUNT(*)::int AS count FROM users WHERE role = 'musician'"),
        pool.query("SELECT COUNT(*)::int AS count FROM users WHERE role = 'customer'"),
        pool.query('SELECT COUNT(*)::int AS count FROM bookings'),
        pool.query("SELECT COUNT(*)::int AS count FROM bookings WHERE status = 'pending'"),
        pool.query('SELECT COUNT(*)::int AS count FROM payments'),
        pool.query('SELECT status, COUNT(*)::int AS count FROM bookings GROUP BY status ORDER BY status'),
        pool.query(
          `SELECT b.id, b.event_date, b.event_type, b.status, b.amount,
                  customer.full_name AS customer_name,
                  COALESCE(profile.stage_name, musician.full_name) AS musician_name
           FROM bookings b
           JOIN users customer ON customer.id = b.customer_id
           JOIN users musician ON musician.id = b.musician_id
           LEFT JOIN musician_profiles profile ON profile.user_id = musician.id
           ORDER BY b.created_at DESC LIMIT 6`,
        ),
        pool.query(
          `SELECT id, full_name, email, role, created_at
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
        paymentRecords: payments.rows[0].count,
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
    values.push(status === 'active')
    conditions.push(`u.is_active = $${values.length}`)
  }
  if (search) {
    values.push(`%${search}%`)
    conditions.push(`(u.full_name ILIKE $${values.length} OR u.email ILIKE $${values.length}
                     OR u.phone ILIKE $${values.length} OR COALESCE(p.stage_name, '') ILIKE $${values.length})`)
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const offset = (page - 1) * pageSize

  try {
    const [count, result] = await Promise.all([
      pool.query(
        `SELECT COUNT(*)::int AS total
         FROM users u
         LEFT JOIN musician_profiles p ON p.user_id = u.id
         ${where}`,
        values,
      ),
      pool.query(
        `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.is_active, u.created_at,
                p.stage_name
         FROM users u
         LEFT JOIN musician_profiles p ON p.user_id = u.id
         ${where}
         ORDER BY u.created_at DESC, u.id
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
      `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.is_active, u.created_at,
              COALESCE(p.profile_image_url, u.profile_image_url) AS profile_image_url,
              p.stage_name, p.bio, p.genres, p.city, p.region_code, p.province_code,
              p.city_municipality_code, p.starting_price, p.event_types
       FROM users u
       LEFT JOIN musician_profiles p ON p.user_id = u.id
       WHERE u.id = $1`,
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
  if (id.data === req.user?.id && (input.isActive === false || input.role && input.role !== 'admin')) {
    res.status(400).json({ message: 'You cannot deactivate or change your own administrator account.' })
    return
  }

  const columns: Record<keyof typeof input, string> = {
    fullName: 'full_name',
    email: 'email',
    phone: 'phone',
    role: 'role',
    isActive: 'is_active',
  }
  const values: unknown[] = [id.data]
  const assignments = Object.entries(input).map(([key, value]) => {
    values.push(key === 'email' ? String(value).toLowerCase() : value)
    return `${columns[key as keyof typeof input]} = $${values.length}`
  })

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await client.query(
      `UPDATE users SET ${assignments.join(', ')}, updated_at = NOW()
       WHERE id = $1
       RETURNING id, full_name, email, phone, role, is_active, created_at`,
      values,
    )
    if (!result.rows[0]) {
      await client.query('ROLLBACK')
      res.status(404).json({ message: 'User not found.' })
      return
    }
    if (input.role === 'musician') {
      await client.query(
        `INSERT INTO musician_profiles (user_id, stage_name)
         SELECT id, full_name FROM users WHERE id = $1
         ON CONFLICT (user_id) DO NOTHING`,
        [id.data],
      )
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
      `SELECT u.id, u.full_name, u.email, u.phone, u.is_active, u.created_at,
              p.stage_name, p.bio, p.genres, p.city
       FROM users u
       LEFT JOIN musician_profiles p ON p.user_id = u.id
       WHERE u.role = 'musician'
         AND ($1 = '' OR u.full_name ILIKE $2 OR u.email ILIKE $2
              OR COALESCE(p.stage_name, '') ILIKE $2 OR COALESCE(p.city, '') ILIKE $2)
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
      `SELECT b.id, b.event_name, b.event_date, b.event_type, b.location, b.status, b.amount, b.created_at,
              customer.full_name AS customer_name,
              COALESCE(profile.stage_name, musician.full_name) AS musician_name
       FROM bookings b
       JOIN users customer ON customer.id = b.customer_id
       JOIN users musician ON musician.id = b.musician_id
       LEFT JOIN musician_profiles profile ON profile.user_id = musician.id
       WHERE ($1::text IS NULL OR b.status = $1)
         AND ($2 = '' OR b.event_type ILIKE $3 OR b.location ILIKE $3
              OR customer.full_name ILIKE $3 OR musician.full_name ILIKE $3)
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
      `SELECT b.id, b.event_date, b.event_type, b.location, b.notes, b.status, b.amount, b.created_at,
              b.event_name, b.event_duration_minutes, b.guest_count, b.event_description,
              b.venue_name, b.venue_address, b.city, b.province, b.postal_code,
              b.map_url, b.venue_type, b.venue_instructions, b.deposit_amount,
              customer.full_name AS customer_name, customer.email AS customer_email,
              COALESCE(profile.stage_name, musician.full_name) AS musician_name,
              musician.email AS musician_email
       FROM bookings b
       JOIN users customer ON customer.id = b.customer_id
       JOIN users musician ON musician.id = b.musician_id
       LEFT JOIN musician_profiles profile ON profile.user_id = musician.id
       WHERE b.id = $1`,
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

router.get('/payments', async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT p.id, p.amount, p.currency, p.status, p.payment_type,
              p.payment_method, p.reference, p.created_at,
              b.id AS booking_id, b.event_type, b.event_date, b.status AS booking_status,
              customer.full_name AS customer_name
       FROM payments p
       JOIN bookings b ON b.id = p.booking_id
       JOIN users customer ON customer.id = b.customer_id
       ORDER BY p.created_at DESC LIMIT 100`,
    )
    res.json({ payments: result.rows })
  } catch (error) {
    next(error)
  }
})

router.patch('/payments/:id', async (req, res, next) => {
  const id = z.string().uuid().safeParse(req.params.id)
  const parsed = paymentVerificationSchema.safeParse(req.body)
  if (!id.success || !parsed.success) {
    res.status(400).json({ message: 'Choose a valid payment verification status.' })
    return
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const initial = await client.query(
      `SELECT b.musician_id FROM payments p
       JOIN bookings b ON b.id = p.booking_id
       WHERE p.id = $1`,
      [id.data],
    )
    if (!initial.rows[0]) {
      await client.query('ROLLBACK')
      res.status(404).json({ message: 'Payment record not found.' })
      return
    }
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [initial.rows[0].musician_id])
    const result = await client.query(
      `SELECT p.id, p.booking_id, p.amount, p.payment_type, p.status AS payment_status,
              p.reference, b.status AS booking_status, b.customer_id, b.musician_id,
              b.event_date, b.event_duration_minutes
       FROM payments p
       JOIN bookings b ON b.id = p.booking_id
       WHERE p.id = $1
       FOR UPDATE OF p, b`,
      [id.data],
    )
    const payment = result.rows[0]
    if (!payment || payment.payment_status !== 'pending' || !payment.reference) {
      await client.query('ROLLBACK')
      res.status(409).json({ message: 'Only submitted, pending payment references can be verified.' })
      return
    }

    if (parsed.data.status === 'paid') {
      const allowedBookingStatuses = payment.payment_type === 'deposit'
        ? ['accepted', 'awaiting_payment']
        : ['confirmed']
      if (!allowedBookingStatuses.includes(payment.booking_status)) {
        await client.query('ROLLBACK')
        res.status(409).json({ message: 'This booking is not in a state that can accept this payment.' })
        return
      }
      if (payment.payment_type === 'deposit') {
        const overlap = await client.query(
          `SELECT id FROM bookings
           WHERE musician_id = $1 AND id <> $2
             AND status IN ('accepted', 'awaiting_payment', 'confirmed')
             AND event_date < $3::timestamptz + ($4 * INTERVAL '1 minute')
             AND event_date + (event_duration_minutes * INTERVAL '1 minute') > $3::timestamptz
           LIMIT 1`,
          [payment.musician_id, payment.booking_id, payment.event_date, payment.event_duration_minutes],
        )
        if (overlap.rows[0]) {
          await client.query('ROLLBACK')
          res.status(409).json({ message: 'Another accepted or confirmed booking overlaps this performance time.' })
          return
        }
      }
    }

    await client.query(
      `UPDATE payments
       SET status = $2, verified_by = $3, verified_at = NOW(), updated_at = NOW()
       WHERE id = $1`,
      [id.data, parsed.data.status, req.user?.id],
    )
    if (parsed.data.status === 'paid' && payment.payment_type === 'deposit') {
      await client.query(
        `UPDATE bookings SET status = 'confirmed', updated_at = NOW() WHERE id = $1`,
        [payment.booking_id],
      )
    }
    if (parsed.data.status === 'paid') {
      await notifyBookingUser(
        client,
        payment.customer_id,
        payment.booking_id,
        `payment-verified-customer-${id.data}`,
        'Payment verified',
        payment.payment_type === 'deposit'
          ? 'Your deposit was verified and your booking is confirmed.'
          : 'Your remaining balance payment was verified.',
      )
      await notifyBookingUser(
        client,
        payment.musician_id,
        payment.booking_id,
        `payment-verified-musician-${id.data}`,
        'Payment verified',
        'An administrator verified a customer payment for this booking.',
      )
    } else {
      await notifyBookingUser(
        client,
        payment.customer_id,
        payment.booking_id,
        `payment-failed-customer-${id.data}`,
        'Payment needs attention',
        'The submitted payment reference could not be verified. Please contact Musibanda support.',
      )
    }
    await client.query('COMMIT')
    res.setHeader('Cache-Control', 'no-store')
    res.json({ payment: { id: id.data, status: parsed.data.status } })
  } catch (error) {
    await client.query('ROLLBACK')
    next(error)
  } finally {
    client.release()
  }
})

router.get('/notifications', async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, user_id, title, message, is_read, created_at
       FROM notifications ORDER BY created_at DESC LIMIT 100`,
    )
    res.json({ notifications: result.rows })
  } catch (error) {
    next(error)
  }
})

router.post('/notifications', async (req, res, next) => {
  const inputSchema = z.object({
    title: z.string().trim().min(1).max(160),
    message: z.string().trim().min(1).max(2000),
    userId: z.string().uuid().nullable().optional(),
  })
  const parsed = inputSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Enter a notification title and message.' })
    return
  }
  try {
    const result = await pool.query(
      `INSERT INTO notifications (id, user_id, title, message)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, title, message, is_read, created_at`,
      [randomUUID(), parsed.data.userId ?? null, parsed.data.title, parsed.data.message],
    )
    res.status(201).json({ notification: result.rows[0] })
  } catch (error) {
    next(error)
  }
})

router.patch('/notifications/:id', async (req, res, next) => {
  const id = z.string().uuid().safeParse(req.params.id)
  const parsed = notificationUpdateSchema.safeParse(req.body)
  if (!id.success || !parsed.success) {
    res.status(400).json({ message: 'Provide a valid notification ID and read state.' })
    return
  }
  try {
    const result = await pool.query(
      `UPDATE notifications SET is_read = $2 WHERE id = $1
       RETURNING id, user_id, title, message, is_read, created_at`,
      [id.data, parsed.data.isRead],
    )
    if (!result.rows[0]) {
      res.status(404).json({ message: 'Notification not found.' })
      return
    }
    res.json({ notification: result.rows[0] })
  } catch (error) {
    next(error)
  }
})

export default router
