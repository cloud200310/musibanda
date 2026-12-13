import { Router } from 'express'
import { pool } from '../db/pool.js'

const router = Router()

router.get('/mine', async (req, res, next) => {
  if (req.user?.role !== 'customer' && req.user?.role !== 'musician') {
    res.status(403).json({ message: 'A customer or musician account is required.' })
    return
  }

  try {
    const result = await pool.query(
      `SELECT booking_id AS id,
              COALESCE(event_type, 'Performance') AS title,
              TO_CHAR(event_date, 'FMMonth DD, YYYY') || ' at ' ||
                TO_CHAR(start_time, 'HH12:MI AM') AS message,
              event_date, start_time
       FROM bookings
       WHERE status = 'confirmed'
         AND (event_date + start_time) >= (NOW() AT TIME ZONE 'Asia/Manila')
         AND (event_date + start_time) <= (NOW() AT TIME ZONE 'Asia/Manila') + INTERVAL '24 hours'
         AND (($2 = 'customer' AND customer_id = $1)
           OR ($2 = 'musician' AND musician_id = $1))
       ORDER BY event_date, start_time`,
      [req.user.id, req.user.role],
    )
    res.setHeader('Cache-Control', 'no-store')
    res.json({ notifications: result.rows })
  } catch (error) {
    next(error)
  }
})

export default router
