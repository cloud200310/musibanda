import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../db/pool.js'
import { randomUUID } from 'node:crypto'

const router = Router()
const notificationIdSchema = z.string().uuid()
const notificationUpdateSchema = z.object({ isRead: z.boolean() })

router.get('/mine', async (req, res, next) => {
  if (req.user?.role !== 'customer' && req.user?.role !== 'musician') {
    res.status(403).json({ message: 'A customer or musician account is required.' })
    return
  }

  try {
    const upcoming = await pool.query(
      `SELECT id, COALESCE(event_name, event_type) AS event_name, event_date
       FROM bookings
       WHERE status = 'confirmed'
         AND event_date >= NOW()
         AND event_date <= NOW() + INTERVAL '24 hours'
         AND (($2 = 'customer' AND customer_id = $1)
           OR ($2 = 'musician' AND musician_id = $1))`,
      [req.user.id, req.user.role],
    )
    for (const booking of upcoming.rows) {
      await pool.query(
        `INSERT INTO notifications (id, user_id, booking_id, event_key, title, message)
         VALUES ($1, $2, $3, 'upcoming-performance-24h', 'Upcoming performance',
                 $4)
         ON CONFLICT DO NOTHING`,
        [
          randomUUID(),
          req.user.id,
          booking.id,
          `${booking.event_name} is scheduled for ${new Date(booking.event_date).toLocaleString()}.`,
        ],
      )
    }

    const result = await pool.query(
      `SELECT id, title, message, is_read, created_at
       FROM notifications WHERE user_id = $1
       ORDER BY created_at DESC LIMIT 50`,
      [req.user.id],
    )
    res.setHeader('Cache-Control', 'no-store')
    res.json({ notifications: result.rows })
  } catch (error) {
    next(error)
  }
})

router.patch('/:id', async (req, res, next) => {
  if (req.user?.role !== 'customer' && req.user?.role !== 'musician') {
    res.status(403).json({ message: 'A customer or musician account is required.' })
    return
  }
  const id = notificationIdSchema.safeParse(req.params.id)
  const parsed = notificationUpdateSchema.safeParse(req.body)
  if (!id.success || !parsed.success) {
    res.status(400).json({ message: 'Invalid notification update.' })
    return
  }

  try {
    const result = await pool.query(
      `UPDATE notifications SET is_read = $3
       WHERE id = $1 AND user_id = $2
       RETURNING id, is_read`,
      [id.data, req.user.id, parsed.data.isRead],
    )
    if (!result.rows[0]) {
      res.status(404).json({ message: 'Notification not found.' })
      return
    }
    res.setHeader('Cache-Control', 'no-store')
    res.json({ notification: result.rows[0] })
  } catch (error) {
    next(error)
  }
})

export default router
