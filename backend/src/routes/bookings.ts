import { randomUUID } from 'node:crypto'
import { Router, type Response } from 'express'
import type { PoolClient } from 'pg'
import { z } from 'zod'
import { pool } from '../db/pool.js'

const router = Router()
export const bookingRequestSchema = z.object({
  musicianId: z.string().uuid(),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  duration: z.number().finite().min(0.5).max(12)
    .refine((value) => Number.isInteger(value * 100), 'Duration can have at most two decimal places.'),
  street: z.string().trim().min(1).max(150),
  barangay: z.string().trim().min(1).max(100),
  cityMunicipality: z.string().trim().min(2).max(100),
  province: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().max(20).nullable().optional().default(null),
  eventType: z.string().trim().max(100).nullable().optional().default(null),
  eventDetails: z.string().trim().max(2000).nullable().optional().default(null),
})

const bookingActionSchema = z.object({
  action: z.enum(['accept', 'reject', 'complete']),
})

type BookingAction = z.infer<typeof bookingActionSchema>['action']
type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'rejected' | 'cancelled'

export function getBookingStatusTransition(status: string, action: BookingAction): BookingStatus | null {
  if (status === 'pending') {
    if (action === 'accept') return 'confirmed'
    if (action === 'reject') return 'rejected'
  }
  if (status === 'confirmed' && action === 'complete') return 'completed'
  return null
}

const bookingIdSchema = z.string().uuid()

async function respondAfterRollback(client: PoolClient, res: Response, status: number, message: string) {
  await client.query('ROLLBACK')
  res.status(status).json({ message })
}

function getEventStart(date: string, time: string) {
  return new Date(`${date}T${time}:00+08:00`)
}

function getEventEnd(date: string, time: string, duration: number) {
  return getEventStart(date, time).getTime() + duration * 60 * 60 * 1000
}

router.post('/', async (req, res, next) => {
  if (req.user?.role !== 'customer') {
    res.status(403).json({ message: 'A customer account is required to request a booking.' })
    return
  }
  const parsed = bookingRequestSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Check the booking details and try again.' })
    return
  }

  const input = parsed.data
  const date = new Date(`${input.eventDate}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== input.eventDate) {
    res.status(400).json({ message: 'Enter a valid event date.' })
    return
  }
  const eventStart = getEventStart(input.eventDate, input.startTime)
  if (eventStart <= new Date()) {
    res.status(400).json({ message: 'Choose a future event date and start time.' })
    return
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const musician = await client.query(
      `SELECT user_id FROM users
       WHERE user_id = $1 AND role = 'musician' AND account_status = 'active'
       FOR UPDATE`,
      [input.musicianId],
    )
    if (!musician.rows[0]) {
      await respondAfterRollback(client, res, 404, 'This musician is not available.')
      return
    }

    const profileResult = await client.query(
      `SELECT stage_name, bio, genres, city_municipality, starting_price
       FROM musician_profiles WHERE user_id = $1`,
      [input.musicianId],
    )
    const profile = profileResult.rows[0]
    if (!profile || !profile.stage_name?.trim() || !profile.city_municipality?.trim() || !profile.genres?.length) {
      await respondAfterRollback(client, res, 409, 'This musician has not completed their booking profile.')
      return
    }
    if (!Number.isFinite(Number(profile.starting_price)) || Number(profile.starting_price) <= 0) {
      await respondAfterRollback(client, res, 409, 'This musician has not set a starting price yet.')
      return
    }

    const overlap = await client.query(
      `SELECT booking_id FROM bookings
       WHERE musician_id = $1
         AND status = 'confirmed'
         AND (event_date + start_time) < ($2::timestamp + ($3::numeric * INTERVAL '1 hour'))
         AND (event_date + start_time + (duration * INTERVAL '1 hour')) > $2::timestamp
       LIMIT 1`,
      [input.musicianId, `${input.eventDate} ${input.startTime}:00`, input.duration],
    )
    if (overlap.rows[0]) {
      await respondAfterRollback(client, res, 409, 'This musician already has a booking during that time.')
      return
    }

    const bookingId = randomUUID()
    const result = await client.query(
      `INSERT INTO bookings (
         booking_id, customer_id, musician_id, event_date, start_time, duration,
         street, barangay, city_municipality, province, postal_code,
         event_type, event_details, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'pending')
       RETURNING booking_id, event_date, start_time, duration, street, barangay,
                 city_municipality, province, postal_code, event_type, event_details,
                 status, created_at`,
      [
        bookingId,
        req.user.id,
        input.musicianId,
        input.eventDate,
        input.startTime,
        input.duration,
        input.street,
        input.barangay,
        input.cityMunicipality,
        input.province,
        input.postalCode,
        input.eventType,
        input.eventDetails,
      ],
    )
    await client.query('COMMIT')
    res.setHeader('Cache-Control', 'no-store')
    res.status(201).json({ booking: result.rows[0] })
  } catch (error) {
    await client.query('ROLLBACK')
    next(error)
  } finally {
    client.release()
  }
})

router.get('/mine', async (req, res, next) => {
  if (req.user?.role !== 'musician' && req.user?.role !== 'customer') {
    res.status(403).json({ message: 'A customer or musician account is required.' })
    return
  }

  try {
    const result = req.user.role === 'musician'
      ? await pool.query(
          `SELECT b.*,
                  CONCAT_WS(' ', customer.first_name, NULLIF(customer.middle_name, ''), customer.last_name) AS customer_name,
                  customer.email AS customer_email, customer.contact_number AS customer_contact_number
           FROM bookings b
           JOIN users customer ON customer.user_id = b.customer_id
           WHERE b.musician_id = $1
           ORDER BY b.created_at DESC LIMIT 100`,
          [req.user.id],
        )
      : await pool.query(
          `SELECT b.*, musician_profile.stage_name AS musician_name,
                  COALESCE(musician_profile.genres, '{}') AS musician_genres,
                  musician_profile.city_municipality AS musician_city_municipality,
                  musician_profile.province AS musician_province,
                  musician_profile.profile_image_url AS musician_profile_image_url
           FROM bookings b
           JOIN users musician ON musician.user_id = b.musician_id
           LEFT JOIN musician_profiles musician_profile ON musician_profile.user_id = musician.user_id
           WHERE b.customer_id = $1
           ORDER BY b.created_at DESC LIMIT 100`,
          [req.user.id],
        )
    res.setHeader('Cache-Control', 'no-store')
    res.json({ bookings: result.rows })
  } catch (error) {
    next(error)
  }
})

router.patch('/:id/status', async (req, res, next) => {
  if (req.user?.role !== 'musician') {
    res.status(403).json({ message: 'A musician account is required.' })
    return
  }
  const id = bookingIdSchema.safeParse(req.params.id)
  const parsed = bookingActionSchema.safeParse(req.body)
  if (!id.success || !parsed.success) {
    res.status(400).json({ message: 'Check the booking action and try again.' })
    return
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const bookingOwner = await client.query(
      'SELECT musician_id FROM bookings WHERE booking_id = $1',
      [id.data],
    )
    if (!bookingOwner.rows[0] || bookingOwner.rows[0].musician_id !== req.user.id) {
      await respondAfterRollback(client, res, 404, 'Booking not found.')
      return
    }
    await client.query('SELECT user_id FROM users WHERE user_id = $1 FOR UPDATE', [req.user.id])
    const result = await client.query(
      `SELECT booking_id, customer_id, musician_id, event_date, start_time, duration, status
       FROM bookings WHERE booking_id = $1 AND musician_id = $2 FOR UPDATE`,
      [id.data, req.user.id],
    )
    const booking = result.rows[0]
    if (!booking) {
      await respondAfterRollback(client, res, 404, 'Booking not found.')
      return
    }

    const action = parsed.data.action
    const nextStatus = getBookingStatusTransition(booking.status, action)
    if (!nextStatus) {
      const message = action === 'complete'
        ? 'Only confirmed bookings can be completed.'
        : action === 'accept'
          ? 'Only pending booking requests can be accepted.'
          : 'Only pending booking requests can be rejected.'
      await respondAfterRollback(client, res, 409, message)
      return
    }
    if (action === 'complete') {
      const date = booking.event_date instanceof Date
        ? booking.event_date.toISOString().slice(0, 10)
        : String(booking.event_date).slice(0, 10)
      if (getEventEnd(date, String(booking.start_time).slice(0, 5), Number(booking.duration)) > Date.now()) {
        await respondAfterRollback(client, res, 409, 'The performance can only be completed after its scheduled end time.')
        return
      }
    }

    if (action === 'accept') {
      const overlap = await client.query(
        `SELECT booking_id FROM bookings
         WHERE musician_id = $1 AND booking_id <> $2 AND status = 'confirmed'
           AND (event_date + start_time) < ($3::timestamp + ($4::numeric * INTERVAL '1 hour'))
           AND (event_date + start_time + (duration * INTERVAL '1 hour')) > $3::timestamp
         LIMIT 1`,
        [
          req.user.id,
          id.data,
          `${booking.event_date instanceof Date ? booking.event_date.toISOString().slice(0, 10) : String(booking.event_date).slice(0, 10)} ${String(booking.start_time).slice(0, 8)}`,
          Number(booking.duration),
        ],
      )
      if (overlap.rows[0]) {
        await respondAfterRollback(client, res, 409, 'You already have a confirmed booking during that time.')
        return
      }
    }

    await client.query(
      'UPDATE bookings SET status = $2, updated_at = NOW() WHERE booking_id = $1',
      [id.data, nextStatus],
    )

    await client.query('COMMIT')
    res.setHeader('Cache-Control', 'no-store')
    res.json({ booking: { booking_id: id.data, status: nextStatus } })
  } catch (error) {
    await client.query('ROLLBACK')
    next(error)
  } finally {
    client.release()
  }
})

router.patch('/:id/cancel', async (req, res, next) => {
  if (req.user?.role !== 'customer') {
    res.status(403).json({ message: 'A customer account is required.' })
    return
  }
  const id = bookingIdSchema.safeParse(req.params.id)
  if (!id.success) {
    res.status(400).json({ message: 'Invalid booking ID.' })
    return
  }
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await client.query(
      `SELECT booking_id, status FROM bookings
       WHERE booking_id = $1 AND customer_id = $2 FOR UPDATE`,
      [id.data, req.user.id],
    )
    const booking = result.rows[0]
    if (!booking) {
      await respondAfterRollback(client, res, 404, 'Booking not found.')
      return
    }
    if (booking.status !== 'pending') {
      await respondAfterRollback(client, res, 409, 'Only pending booking requests can be cancelled.')
      return
    }
    await client.query(
      `UPDATE bookings SET status = 'cancelled', updated_at = NOW() WHERE booking_id = $1`,
      [id.data],
    )
    await client.query('COMMIT')
    res.setHeader('Cache-Control', 'no-store')
    res.json({ booking: { booking_id: id.data, status: 'cancelled' } })
  } catch (error) {
    await client.query('ROLLBACK')
    next(error)
  } finally {
    client.release()
  }
})

export default router
