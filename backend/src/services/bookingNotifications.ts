import { randomUUID } from 'node:crypto'
import type { PoolClient } from 'pg'

export async function notifyBookingUser(
  client: PoolClient,
  userId: string,
  bookingId: string,
  eventKey: string,
  title: string,
  message: string,
) {
  await client.query(
    `INSERT INTO notifications (id, user_id, booking_id, event_key, title, message)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT DO NOTHING`,
    [randomUUID(), userId, bookingId, eventKey, title, message],
  )
}

export async function notifyBookingAdmins(
  client: PoolClient,
  bookingId: string,
  eventKey: string,
  title: string,
  message: string,
) {
  const admins = await client.query(
    "SELECT id FROM users WHERE role = 'admin' AND is_active = TRUE",
  )
  await Promise.all(admins.rows.map(({ id }: { id: string }) =>
    notifyBookingUser(client, id, bookingId, eventKey, title, message),
  ))
}
