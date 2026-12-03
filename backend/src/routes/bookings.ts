import { randomUUID } from 'node:crypto'
import { Router, type Response } from 'express'
import type { PoolClient } from 'pg'
import { z } from 'zod'
import { pool } from '../db/pool.js'
import { notifyBookingAdmins, notifyBookingUser } from '../services/bookingNotifications.js'

const router = Router()
const paymentMethods = ['gcash', 'maya', 'bank_transfer'] as const
const eventTypes = ['Wedding', 'Birthday', 'Anniversary', 'Concert', 'Private Party', 'Corporate Event', 'Graduation', 'Other'] as const
const mapUrlSchema = z.union([
  z.literal(''),
  z.string().url().max(2048).refine((value) => /^https?:\/\//i.test(value)),
])

export const bookingRequestSchema = z.object({
  musicianId: z.string().uuid(),
  eventName: z.string().trim().min(2).max(120),
  eventType: z.enum(eventTypes),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  eventStartTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  durationMinutes: z.number().int().min(30).max(720),
  guestCount: z.number().int().min(1).max(100000),
  eventDescription: z.string().trim().max(2000).optional().default(''),
  venueName: z.string().trim().min(2).max(160),
  venueAddress: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(120),
  province: z.string().trim().min(2).max(120),
  postalCode: z.string().trim().max(20).optional().default(''),
  mapUrl: mapUrlSchema.optional().default(''),
  venueType: z.enum(['indoor', 'outdoor']),
  venueInstructions: z.string().trim().max(1000).optional().default(''),
})

export const paymentSubmissionSchema = z.object({
  paymentType: z.enum(['deposit', 'balance']),
  paymentMethod: z.enum(paymentMethods),
  reference: z.string().trim().min(3).max(120),
}).strict()

const bookingActionSchema = z.object({
  action: z.enum(['accept', 'reject', 'complete']),
})

const bookingIdSchema = z.string().uuid()
const depositRate = 0.3
const overlapStatuses = ['accepted', 'awaiting_payment', 'confirmed']

async function respondAfterRollback(
  client: PoolClient,
  res: Response,
  status: number,
  message: string,
) {
  await client.query('ROLLBACK')
  res.status(status).json({ message })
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
  const eventDate = new Date(`${input.eventDate}T${input.eventStartTime}:00+08:00`)
  if (eventDate <= new Date()) {
    res.status(400).json({ message: 'Choose a future event date and start time.' })
    return
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const musician = await client.query(
      `SELECT id FROM users
       WHERE id = $1 AND role = 'musician' AND is_active = TRUE
       FOR UPDATE`,
      [input.musicianId],
    )
    if (!musician.rows[0]) {
      await respondAfterRollback(client, res, 404, 'This musician is not available.')
      return
    }

    const profileResult = await client.query(
      `SELECT stage_name, bio, genres, city, starting_price
       FROM musician_profiles WHERE user_id = $1`,
      [input.musicianId],
    )
    const profile = profileResult.rows[0]
    if (!profile || !profile.stage_name?.trim() || !profile.city?.trim() || !profile.genres?.length) {
      await respondAfterRollback(client, res, 409, 'This musician has not completed their booking profile.')
      return
    }
    const performanceFee = Number(profile.starting_price)
    if (!Number.isFinite(performanceFee) || performanceFee <= 0) {
      await respondAfterRollback(client, res, 409, 'This musician has not set a starting price yet.')
      return
    }

    const overlap = await client.query(
      `SELECT id FROM bookings
       WHERE musician_id = $1
         AND status = ANY($2::text[])
         AND event_date < $3::timestamptz + ($4 * INTERVAL '1 minute')
         AND event_date + (event_duration_minutes * INTERVAL '1 minute') > $3::timestamptz
       LIMIT 1`,
      [input.musicianId, overlapStatuses, eventDate, input.durationMinutes],
    )
    if (overlap.rows[0]) {
      await respondAfterRollback(client, res, 409, 'This musician already has a booking during that time.')
      return
    }

    const amount = performanceFee
    const depositAmount = Math.max(0.01, Math.round(amount * depositRate * 100) / 100)
    const bookingId = randomUUID()
    const location = `${input.venueAddress}, ${input.city}, ${input.province}`
    const result = await client.query(
      `INSERT INTO bookings (
         id, customer_id, musician_id, event_date, event_type, location, notes,
         status, amount, event_name, event_duration_minutes, guest_count,
         event_description, venue_name, venue_address, city, province,
         postal_code, map_url, venue_type, venue_instructions,
         additional_charges, deposit_amount
       )
       VALUES (
         $1, $2, $3, $4, $5, $6, $7, 'pending', $8, $9, $10, $11, $12,
         $13, $14, $15, $16, $17, $18, $19, $20, 0, $21
       )
       RETURNING id, event_date, event_type, status, amount, additional_charges, deposit_amount`,
      [
        bookingId,
        req.user.id,
        input.musicianId,
        eventDate,
        input.eventType,
        location,
        input.eventDescription,
        amount,
        input.eventName,
        input.durationMinutes,
        input.guestCount,
        input.eventDescription,
        input.venueName,
        input.venueAddress,
        input.city,
        input.province,
        input.postalCode,
        input.mapUrl,
        input.venueType,
        input.venueInstructions,
        depositAmount,
      ],
    )
    await notifyBookingUser(
      client,
      input.musicianId,
      bookingId,
      'booking-request',
      'New booking request',
      `${input.eventName} — ${input.eventType}`,
    )
    await notifyBookingAdmins(
      client,
      bookingId,
      'booking-request-admin',
      'New booking request',
      `${input.eventName} is waiting for the musician to respond.`,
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
          `SELECT b.*, customer.full_name AS customer_name,
                  customer.email AS customer_email, customer.phone AS customer_phone,
                  COALESCE(payments.history, '[]'::json) AS payment_history
           FROM bookings b
           JOIN users customer ON customer.id = b.customer_id
           LEFT JOIN LATERAL (
             SELECT json_agg(json_build_object(
               'id', p.id, 'amount', p.amount, 'currency', p.currency,
               'status', p.status, 'payment_type', p.payment_type,
               'payment_method', p.payment_method, 'reference', p.reference,
               'created_at', p.created_at, 'verified_at', p.verified_at
             ) ORDER BY p.created_at DESC) AS history
             FROM payments p WHERE p.booking_id = b.id
           ) payments ON TRUE
           WHERE b.musician_id = $1
           ORDER BY b.created_at DESC LIMIT 100`,
          [req.user.id],
        )
      : await pool.query(
          `SELECT b.*, musician_profile.stage_name AS musician_name,
                  musician_profile.genres AS musician_genres,
                  musician_profile.city AS musician_city,
                  musician_profile.profile_image_url AS musician_profile_image_url,
                  COALESCE(payments.history, '[]'::json) AS payment_history
           FROM bookings b
           JOIN users musician ON musician.id = b.musician_id
           LEFT JOIN musician_profiles musician_profile ON musician_profile.user_id = musician.id
           LEFT JOIN LATERAL (
             SELECT json_agg(json_build_object(
               'id', p.id, 'amount', p.amount, 'currency', p.currency,
               'status', p.status, 'payment_type', p.payment_type,
               'payment_method', p.payment_method, 'reference', p.reference,
               'created_at', p.created_at, 'verified_at', p.verified_at
             ) ORDER BY p.created_at DESC) AS history
             FROM payments p WHERE p.booking_id = b.id
           ) payments ON TRUE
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
    const bookingOwner = await client.query('SELECT musician_id FROM bookings WHERE id = $1', [id.data])
    if (!bookingOwner.rows[0] || bookingOwner.rows[0].musician_id !== req.user.id) {
      await respondAfterRollback(client, res, 404, 'Booking not found.')
      return
    }
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [req.user.id])
    const result = await client.query(
      `SELECT id, customer_id, musician_id, event_date, event_duration_minutes, status, event_name
       FROM bookings WHERE id = $1 AND musician_id = $2 FOR UPDATE`,
      [id.data, req.user.id],
    )
    const booking = result.rows[0]
    if (!booking) {
      await respondAfterRollback(client, res, 404, 'Booking not found.')
      return
    }

    const action = parsed.data.action
    if (action === 'accept' && booking.status !== 'pending') {
      await respondAfterRollback(client, res, 409, 'Only pending booking requests can be accepted.')
      return
    }
    if (action === 'reject' && booking.status !== 'pending') {
      await respondAfterRollback(client, res, 409, 'Only pending booking requests can be rejected.')
      return
    }
    if (action === 'complete' && booking.status !== 'confirmed') {
      await respondAfterRollback(client, res, 409, 'Only confirmed bookings can be completed.')
      return
    }
    if (action === 'complete') {
      const eventEnd = new Date(booking.event_date).getTime() + booking.event_duration_minutes * 60_000
      if (eventEnd > Date.now()) {
        await respondAfterRollback(client, res, 409, 'The performance can only be completed after its scheduled end time.')
        return
      }
    }

    if (action === 'accept') {
      const overlap = await client.query(
        `SELECT id FROM bookings
         WHERE musician_id = $1 AND id <> $2 AND status = ANY($3::text[])
           AND event_date < $4::timestamptz + ($5 * INTERVAL '1 minute')
           AND event_date + (event_duration_minutes * INTERVAL '1 minute') > $4::timestamptz
         LIMIT 1`,
        [req.user.id, id.data, overlapStatuses, booking.event_date, booking.event_duration_minutes],
      )
      if (overlap.rows[0]) {
        await respondAfterRollback(client, res, 409, 'You already have an accepted or confirmed booking during that time.')
        return
      }
    }

    const nextStatus = action === 'accept' ? 'accepted' : action === 'reject' ? 'rejected' : 'completed'
    await client.query(
      'UPDATE bookings SET status = $2, updated_at = NOW() WHERE id = $1',
      [id.data, nextStatus],
    )
    if (action === 'accept') {
      const deposit = await client.query('SELECT deposit_amount FROM bookings WHERE id = $1', [id.data])
      await client.query(
        `INSERT INTO payments (id, booking_id, amount, payment_type)
         VALUES ($1, $2, $3, 'deposit')`,
        [randomUUID(), id.data, deposit.rows[0].deposit_amount],
      )
    }

    const notification = action === 'accept'
      ? ['booking-accepted', 'Booking accepted', 'Your booking was accepted. Submit the deposit shown in My Bookings to continue.']
      : action === 'reject'
        ? ['booking-rejected', 'Booking declined', 'The musician declined your booking request.']
        : ['booking-completed', 'Performance completed', 'Your musician marked the performance as completed.']
    await notifyBookingUser(client, booking.customer_id, id.data, notification[0], notification[1], notification[2])
    await client.query('COMMIT')
    res.setHeader('Cache-Control', 'no-store')
    res.json({ booking: { id: id.data, status: nextStatus } })
  } catch (error) {
    await client.query('ROLLBACK')
    next(error)
  } finally {
    client.release()
  }
})

router.post('/:id/payments', async (req, res, next) => {
  if (req.user?.role !== 'customer') {
    res.status(403).json({ message: 'A customer account is required.' })
    return
  }
  const id = bookingIdSchema.safeParse(req.params.id)
  const parsed = paymentSubmissionSchema.safeParse(req.body)
  if (!id.success || !parsed.success) {
    res.status(400).json({ message: 'Choose a payment method and enter a valid transaction reference.' })
    return
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await client.query(
      `SELECT id, customer_id, musician_id, status, amount, deposit_amount, additional_charges
       FROM bookings WHERE id = $1 AND customer_id = $2 FOR UPDATE`,
      [id.data, req.user.id],
    )
    const booking = result.rows[0]
    if (!booking) {
      await respondAfterRollback(client, res, 404, 'Booking not found.')
      return
    }
    const { paymentType } = parsed.data
    if (paymentType === 'deposit' && !['accepted', 'awaiting_payment'].includes(booking.status)) {
      await respondAfterRollback(client, res, 409, 'A deposit can only be submitted after the musician accepts the request.')
      return
    }
    if (paymentType === 'balance' && booking.status !== 'confirmed') {
      await respondAfterRollback(client, res, 409, 'The remaining balance is available after the deposit has been verified.')
      return
    }

    const paidResult = await client.query(
      `SELECT COALESCE(SUM(amount), 0)::numeric AS paid
       FROM payments
       WHERE booking_id = $1 AND status = 'paid'
         AND ($2::text = 'balance' OR payment_type = 'deposit')`,
      [id.data, paymentType],
    )
    const due = paymentType === 'deposit'
      ? Number(booking.deposit_amount) - Number(paidResult.rows[0].paid)
      : Number(booking.amount) + Number(booking.additional_charges) - Number(paidResult.rows[0].paid)
    if (!Number.isFinite(due) || due <= 0) {
      await respondAfterRollback(client, res, 409, 'There is no outstanding amount for this payment.')
      return
    }

    const pending = await client.query(
      `SELECT id, reference FROM payments
       WHERE booking_id = $1 AND payment_type = $2 AND status = 'pending'
       ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
      [id.data, paymentType],
    )
    if (pending.rows[0]?.reference) {
      await respondAfterRollback(client, res, 409, 'This payment reference is already awaiting verification.')
      return
    }
    const paymentId = pending.rows[0]?.id ?? randomUUID()
    if (pending.rows[0]) {
      await client.query(
        `UPDATE payments
         SET amount = $2, payment_method = $3, reference = $4, updated_at = NOW()
         WHERE id = $1`,
        [paymentId, due, parsed.data.paymentMethod, parsed.data.reference],
      )
    } else {
      await client.query(
        `INSERT INTO payments (id, booking_id, amount, payment_type, payment_method, reference)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [paymentId, id.data, due, paymentType, parsed.data.paymentMethod, parsed.data.reference],
      )
    }
    if (paymentType === 'deposit') {
      await client.query(
        `UPDATE bookings SET status = 'awaiting_payment', updated_at = NOW() WHERE id = $1`,
        [id.data],
      )
    }
    await notifyBookingUser(
      client,
      booking.musician_id,
      id.data,
      `payment-submitted-${paymentId}`,
      'Payment submitted for verification',
      `A customer submitted a ${paymentType} payment reference for this booking.`,
    )
    await notifyBookingAdmins(
      client,
      id.data,
      `payment-submitted-admin-${paymentId}`,
      'Payment reference needs review',
      `A ${paymentType} payment reference was submitted for verification.`,
    )
    await client.query('COMMIT')
    res.setHeader('Cache-Control', 'no-store')
    res.status(201).json({
      payment: {
        id: paymentId,
        amount: due,
        currency: 'PHP',
        paymentType,
        paymentMethod: parsed.data.paymentMethod,
        reference: parsed.data.reference,
        status: 'pending',
      },
      message: 'Payment reference submitted. It remains pending until administrator verification.',
    })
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
      `SELECT id, musician_id, status FROM bookings
       WHERE id = $1 AND customer_id = $2 FOR UPDATE`,
      [id.data, req.user.id],
    )
    const booking = result.rows[0]
    if (!booking) {
      await respondAfterRollback(client, res, 404, 'Booking not found.')
      return
    }
    if (!['pending', 'accepted', 'awaiting_payment'].includes(booking.status)) {
      await respondAfterRollback(client, res, 409, 'This booking can no longer be cancelled online.')
      return
    }
    await client.query(
      `UPDATE bookings SET status = 'cancelled', updated_at = NOW() WHERE id = $1`,
      [id.data],
    )
    await notifyBookingUser(
      client,
      booking.musician_id,
      id.data,
      'booking-cancelled',
      'Booking cancelled',
      'The customer cancelled this booking request.',
    )
    await notifyBookingAdmins(
      client,
      id.data,
      'booking-cancelled-admin',
      'Booking cancelled',
      'A customer cancelled a booking request.',
    )
    await client.query('COMMIT')
    res.setHeader('Cache-Control', 'no-store')
    res.json({ booking: { id: id.data, status: 'cancelled' } })
  } catch (error) {
    await client.query('ROLLBACK')
    next(error)
  } finally {
    client.release()
  }
})

export default router
