import { useEffect, useState } from 'react'
import { CalendarDays, Check, Mail, MapPin, Music2, Phone, UserRound, X } from 'lucide-react'
import BookingNotifications from '../../components/booking/BookingNotifications'
import { apiRequest } from '../../lib/api'
import {
  bookingStatusStyles,
  formatBookingDate,
  getPaidTotal,
  pesoFormatter,
  type Booking,
} from '../../lib/bookings'

function eventHasEnded(booking: Booking) {
  return new Date(booking.event_date).getTime() + booking.event_duration_minutes * 60_000 <= Date.now()
}

export default function MusicianBookings() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [actionId, setActionId] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let active = true
    apiRequest<{ bookings: Booking[] }>('/bookings/mine')
      .then(({ bookings: results }) => {
        if (active) {
          setBookings(results)
          setError('')
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load your bookings.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [refreshKey])

  async function updateBooking(booking: Booking, action: 'accept' | 'reject' | 'complete') {
    setActionId(booking.id)
    setError('')
    setNotice('')
    try {
      await apiRequest(`/bookings/${booking.id}/status`, {
        method: 'PATCH',
        body: { action },
      })
      setNotice(action === 'accept'
        ? 'Booking accepted. The customer can now submit the deposit reference.'
        : action === 'reject'
          ? 'Booking request declined.'
          : 'Performance marked completed.')
      setRefreshKey((key) => key + 1)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update this booking.')
    } finally {
      setActionId('')
    }
  }

  return (
    <main className="min-h-[70vh] bg-[#0B0D12] px-5 py-12 text-white sm:px-8 lg:px-10 lg:py-16">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">Musician dashboard</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">My Bookings</h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">Review booking requests, contact customers, and manage confirmed performances.</p>
        {notice && <p role="status" className="mt-6 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{notice}</p>}
        {error && <p role="alert" className="mt-6 rounded-xl border border-rose-900 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">{error}</p>}

        {loading ? (
          <p role="status" className="mt-8 rounded-2xl border border-[#303642] bg-[#1B1F29] px-6 py-12 text-center text-sm text-slate-400">Loading your bookings…</p>
        ) : bookings.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-[#303642] bg-[#111827] px-6 py-14 text-center">
            <Music2 size={32} className="mx-auto text-slate-500" />
            <h2 className="mt-4 font-semibold text-white">No booking requests yet</h2>
            <p className="mt-2 text-sm text-slate-400">Requests for your musician profile will appear here.</p>
          </div>
        ) : (
          <div className="mt-8 space-y-4">
            {bookings.map((booking) => (
              <article key={booking.id} className="rounded-2xl border border-[#303642] bg-[#1B1F29] p-5 sm:p-6">
                <header className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-blue-300">{booking.event_name}</p>
                    <h2 className="mt-1 text-xl font-bold text-white">{booking.event_type}</h2>
                    <p className="mt-1 text-sm text-slate-400">Requested {formatBookingDate(booking.created_at)}</p>
                  </div>
                  <span className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${bookingStatusStyles[booking.status]}`}>
                    {booking.status.replace('_', ' ')}
                  </span>
                </header>

                <div className="mt-5 grid gap-5 md:grid-cols-[1fr_1.2fr]">
                  <section className="rounded-xl border border-[#303642] bg-[#111827] p-4">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                      <UserRound size={16} className="text-blue-300" /> Customer
                    </h3>
                    <p className="mt-3 font-semibold text-slate-200">{booking.customer_name}</p>
                    <a href={`mailto:${booking.customer_email}`} className="mt-2 flex items-center gap-2 break-all text-sm text-slate-400 transition hover:text-blue-300">
                      <Mail size={15} className="shrink-0" /> {booking.customer_email}
                    </a>
                    <a href={`tel:${booking.customer_phone}`} className="mt-2 flex items-center gap-2 text-sm text-slate-400 transition hover:text-blue-300">
                      <Phone size={15} className="shrink-0" /> {booking.customer_phone}
                    </a>
                  </section>

                  <section className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#303642] bg-[#111827] p-4">
                      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400"><CalendarDays size={15} /> Date and time</p>
                      <p className="mt-2 text-sm font-semibold text-slate-200">{formatBookingDate(booking.event_date)}</p>
                    </div>
                    <div className="rounded-xl border border-[#303642] bg-[#111827] p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Performance</p>
                      <p className="mt-2 text-sm font-semibold text-slate-200">{booking.event_duration_minutes / 60} hours · {booking.guest_count} guests</p>
                    </div>
                    <div className="rounded-xl border border-[#303642] bg-[#111827] p-4 sm:col-span-2">
                      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400"><MapPin size={15} /> Performance Location</p>
                      <p className="mt-2 font-semibold text-slate-200">{booking.venue_name}</p>
                      <p className="mt-1 text-sm text-slate-400">{booking.venue_address}, {booking.city}, {booking.province} {booking.postal_code}</p>
                      <p className="mt-1 text-sm text-slate-400">{booking.venue_type === 'indoor' ? 'Indoor' : 'Outdoor'} event</p>
                      {booking.map_url && <a href={booking.map_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm text-blue-300 hover:text-blue-200">Open map <MapPin size={13} /></a>}
                      {booking.venue_instructions && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-400">Instructions: {booking.venue_instructions}</p>}
                    </div>
                    <div className="rounded-xl border border-[#303642] bg-[#111827] p-4 sm:col-span-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Booking amount</p>
                      <p className="mt-2 text-sm font-semibold text-slate-200">{pesoFormatter.format(Number(booking.amount) + Number(booking.additional_charges))}</p>
                      <p className="mt-1 text-xs text-slate-400">Verified payments: {pesoFormatter.format(getPaidTotal(booking))}</p>
                    </div>
                  </section>
                </div>

                {booking.event_description && <p className="mt-4 rounded-xl border border-[#303642] bg-[#111827] p-4 text-sm leading-6 text-slate-300"><span className="font-semibold text-slate-200">Event details: </span>{booking.event_description}</p>}
                <section className="mt-4 rounded-xl border border-[#303642] bg-[#111827] p-4">
                  <h3 className="text-sm font-bold text-white">Payment activity</h3>
                  {booking.payment_history.length ? (
                    <ul className="mt-3 space-y-2">
                      {booking.payment_history.map((payment) => (
                        <li key={payment.id} className="flex flex-wrap justify-between gap-2 text-sm">
                          <span className="text-slate-300">{payment.payment_type} · {pesoFormatter.format(Number(payment.amount))} · {payment.payment_method || 'Method not selected'} · {payment.reference || 'Waiting for customer reference'}</span>
                          <span className={payment.status === 'paid' ? 'font-semibold text-emerald-200' : 'font-semibold text-amber-200'}>{payment.status === 'paid' ? 'Verified' : payment.status === 'pending' ? 'Pending verification' : payment.status}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-2 text-sm text-slate-400">No payment activity yet.</p>}
                  <p className="mt-3 text-xs text-slate-500">Payment records are read-only for musicians. Only administrators can verify submitted references.</p>
                </section>

                {booking.status === 'pending' && (
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button type="button" disabled={actionId === booking.id} onClick={() => void updateBooking(booking, 'accept')} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"><Check size={16} />Accept request</button>
                    <button type="button" disabled={actionId === booking.id} onClick={() => void updateBooking(booking, 'reject')} className="inline-flex items-center gap-2 rounded-xl border border-rose-900 px-4 py-2.5 text-sm font-bold text-rose-200 transition hover:bg-rose-950/40 disabled:opacity-50"><X size={16} />Decline</button>
                  </div>
                )}
                {booking.status === 'confirmed' && eventHasEnded(booking) && (
                  <button type="button" disabled={actionId === booking.id} onClick={() => void updateBooking(booking, 'complete')} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-500 disabled:opacity-50"><Check size={16} />Mark performance completed</button>
                )}
              </article>
            ))}
          </div>
        )}

        <BookingNotifications refreshKey={refreshKey} />
      </div>
    </main>
  )
}
