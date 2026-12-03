ALTER TABLE bookings
  ADD COLUMN event_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN event_duration_minutes INTEGER NOT NULL DEFAULT 60
    CHECK (event_duration_minutes BETWEEN 30 AND 720),
  ADD COLUMN guest_count INTEGER NOT NULL DEFAULT 1
    CHECK (guest_count BETWEEN 1 AND 100000),
  ADD COLUMN event_description TEXT NOT NULL DEFAULT '',
  ADD COLUMN venue_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN venue_address TEXT NOT NULL DEFAULT '',
  ADD COLUMN city TEXT NOT NULL DEFAULT '',
  ADD COLUMN province TEXT NOT NULL DEFAULT '',
  ADD COLUMN postal_code TEXT NOT NULL DEFAULT '',
  ADD COLUMN map_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN venue_type TEXT NOT NULL DEFAULT 'indoor'
    CHECK (venue_type IN ('indoor', 'outdoor')),
  ADD COLUMN venue_instructions TEXT NOT NULL DEFAULT '',
  ADD COLUMN additional_charges NUMERIC(12, 2) NOT NULL DEFAULT 0
    CHECK (additional_charges >= 0),
  ADD COLUMN deposit_amount NUMERIC(12, 2) NOT NULL DEFAULT 0
    CHECK (deposit_amount >= 0);

UPDATE bookings
SET event_name = event_type,
    venue_address = location,
    deposit_amount = ROUND(amount * 0.30, 2);

ALTER TABLE bookings
  DROP CONSTRAINT bookings_status_check,
  ADD CONSTRAINT bookings_status_check
    CHECK (status IN ('pending', 'accepted', 'rejected', 'awaiting_payment', 'confirmed', 'completed', 'cancelled'));

ALTER TABLE payments
  DROP CONSTRAINT payments_booking_id_key,
  ADD COLUMN payment_type TEXT NOT NULL DEFAULT 'deposit'
    CHECK (payment_type IN ('deposit', 'balance'));

CREATE INDEX bookings_musician_status_date_idx
  ON bookings (musician_id, status, event_date);
CREATE INDEX payments_booking_created_at_idx
  ON payments (booking_id, created_at DESC);

ALTER TABLE notifications
  ADD COLUMN booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE,
  ADD COLUMN event_key TEXT;

CREATE UNIQUE INDEX notifications_booking_event_unique
  ON notifications (user_id, booking_id, event_key)
  WHERE user_id IS NOT NULL AND booking_id IS NOT NULL AND event_key IS NOT NULL;
