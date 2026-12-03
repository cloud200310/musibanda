import { Router } from 'express'
import { pool } from '../db/pool.js'

const router = Router()

router.get('/mine', async (req, res, next) => {
  if (req.user?.role !== 'musician') {
    res.status(403).json({ message: 'A musician account is required.' })
    return
  }

  try {
    const result = await pool.query(
      `SELECT b.id, b.event_date, b.event_type, b.location, b.notes,
              b.status, b.amount, b.created_at,
              customer.full_name AS customer_name,
              customer.email AS customer_email,
              customer.phone AS customer_phone
       FROM bookings b
       JOIN users customer ON customer.id = b.customer_id
       WHERE b.musician_id = $1
       ORDER BY b.created_at DESC
       LIMIT 100`,
      [req.user.id],
    )
    res.setHeader('Cache-Control', 'no-store')
    res.json({ bookings: result.rows })
  } catch (error) {
    next(error)
  }
})

export default router
