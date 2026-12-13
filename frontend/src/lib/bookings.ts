export type BookingStatus =
  | 'pending'
  | 'rejected'
  | 'confirmed'
  | 'completed'
  | 'cancelled'

export type Booking = {
  booking_id: string
  customer_id: string
  musician_id: string
  event_date: string
  start_time: string
  duration: string
  street: string
  barangay: string
  city_municipality: string
  province: string
  postal_code: string | null
  event_type: string | null
  event_details: string | null
  status: BookingStatus
  created_at: string
  customer_name?: string
  customer_email?: string
  customer_contact_number?: string | null
  musician_name?: string
  musician_genres?: string[]
  musician_city_municipality?: string | null
  musician_province?: string | null
  musician_profile_image_url?: string | null
}

export const bookingEventTypes = [
  'Wedding',
  'Birthday',
  'Anniversary',
  'Concert',
  'Private Party',
  'Corporate Event',
  'Graduation',
  'Other',
] as const

export const pesoFormatter = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 2,
})

export const bookingStatusStyles: Record<BookingStatus, string> = {
  pending: 'border-amber-400/20 bg-amber-400/10 text-amber-200',
  confirmed: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200',
  completed: 'border-blue-400/20 bg-blue-400/10 text-blue-200',
  cancelled: 'border-slate-400/20 bg-slate-400/10 text-slate-300',
  rejected: 'border-rose-400/20 bg-rose-400/10 text-rose-200',
}

export function formatBookingDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export function formatBookingSchedule(date: string, time: string) {
  const parsed = new Date(`${date.slice(0, 10)}T${time.slice(0, 5)}:00+08:00`)
  return Number.isNaN(parsed.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(parsed)
}

export function formatBookingAddress(booking: Pick<Booking, 'street' | 'barangay' | 'city_municipality' | 'province' | 'postal_code'>) {
  return [
    booking.street,
    booking.barangay,
    booking.city_municipality,
    booking.province,
    booking.postal_code,
  ].filter(Boolean).join(', ')
}
