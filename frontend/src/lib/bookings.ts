export type BookingStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'awaiting_payment'
  | 'confirmed'
  | 'completed'
  | 'cancelled'

export type BookingPayment = {
  id: string
  amount: string
  currency: string
  status: 'pending' | 'paid' | 'failed' | 'refunded'
  payment_type: 'deposit' | 'balance'
  payment_method: string
  reference: string
  created_at: string
  verified_at: string | null
}

export type Booking = {
  id: string
  event_date: string
  event_type: string
  event_name: string
  event_duration_minutes: number
  guest_count: number
  event_description: string
  venue_name: string
  venue_address: string
  city: string
  province: string
  postal_code: string
  map_url: string
  venue_type: 'indoor' | 'outdoor'
  venue_instructions: string
  location: string
  notes: string
  status: BookingStatus
  amount: string
  additional_charges: string
  deposit_amount: string
  created_at: string
  payment_history: BookingPayment[]
  customer_name?: string
  customer_email?: string
  customer_phone?: string
  musician_name?: string
  musician_genres?: string[]
  musician_city?: string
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

export const bookingPaymentMethods = [
  { value: 'gcash', label: 'GCash' },
  { value: 'maya', label: 'Maya' },
  { value: 'bank_transfer', label: 'Bank transfer' },
] as const

export const pesoFormatter = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 2,
})

export const bookingStatusStyles: Record<BookingStatus, string> = {
  pending: 'border-amber-400/20 bg-amber-400/10 text-amber-200',
  accepted: 'border-blue-400/20 bg-blue-400/10 text-blue-200',
  awaiting_payment: 'border-amber-400/20 bg-amber-400/10 text-amber-200',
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

export function getPaidTotal(booking: Booking) {
  return booking.payment_history
    .filter((payment) => payment.status === 'paid')
    .reduce((sum, payment) => sum + Number(payment.amount), 0)
}
