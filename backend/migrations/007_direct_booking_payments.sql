BEGIN;

UPDATE bookings
SET status = 'confirmed', updated_at = NOW()
WHERE status IN ('accepted', 'awaiting_payment');

ALTER TABLE bookings
  DROP CONSTRAINT bookings_status_check,
  ADD CONSTRAINT bookings_status_check
    CHECK (status IN ('pending', 'confirmed', 'completed', 'rejected', 'cancelled'));

COMMIT;
