import { useEffect, useState } from 'react'
import { CalendarDays, ChevronDown, ChevronUp, ExternalLink, MapPin, Music2, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import BookingNotifications from '../../components/booking/BookingNotifications'
import { apiRequest, getAssetUrl } from '../../lib/api'
import {
  bookingStatusStyles,
  formatBookingDate,
  pesoFormatter,
  type Booking,
} from '../../lib/bookings'

export default function CustomerBookings() {
  const location = useLocation()
  const locationState = location.state as { notice?: string } | null
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(locationState?.notice ?? '')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [refreshKey, setRefreshKey] = useState(0)
  const [cancellingId, setCancellingId] = useState('')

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

  async function cancelBooking(booking: Booking) {
    if (!window.confirm(`Cancel the booking request for ${booking.event_name}?`)) return
    setCancellingId(booking.id)
    setError('')
    try {
      await apiRequest(`/bookings/${booking.id}/cancel`, { method: 'PATCH' })
      setNotice('Booking cancelled. If you already arranged payment, contact the musician directly.')
      setRefreshKey((key) => key + 1)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not cancel this booking.')
    } finally {
      setCancellingId('')
    }
  }

  return (
    <main className="min-h-[70vh] bg-[#0B0D12] px-5 py-12 text-white sm:px-8 lg:px-10 lg:py-16">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">Customer dashboard</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">My Bookings</h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">Track your booking requests and event details. Payment is arranged and settled directly between you and the musician outside Musibanda, using a method you agree on such as cash, e-wallet, or bank transfer.</p>
        {notice && <p role="status" className="mt-6 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{notice}</p>}
        {error && <p role="alert" className="mt-6 rounded-xl border border-rose-900 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">{error}</p>}

        {loading ? (
          <p role="status" className="mt-8 rounded-2xl border border-[#303642] bg-[#1B1F29] px-6 py-12 text-center text-sm text-slate-400">Loading your bookings…</p>
        ) : bookings.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-[#303642] bg-[#111827] px-6 py-14 text-center">
            <Music2 size={32} className="mx-auto text-slate-500" />
            <h2 className="mt-4 font-semibold text-white">No bookings yet</h2>
            <p className="mt-2 text-sm text-slate-400">Your booking requests and confirmed performances will appear here.</p>
            <Link to="/musicians" className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-500">Browse musicians</Link>
          </div>
        ) : (
          <div className="mt-8 space-y-4">
            {bookings.map((booking) => {
              const feeReference = Number(booking.amount)
              const total = feeReference + Number(booking.additional_charges)
              const cancellable = booking.status === 'pending'
              const imageUrl = getAssetUrl(booking.musician_profile_image_url)
              return (
                <article key={booking.id} className="rounded-2xl border border-[#303642] bg-[#1B1F29] p-5 sm:p-6">
                  <header className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-4">
                      <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#111827]">
                        {imageUrl ? <img src={imageUrl} alt="" className="h-full w-full object-cover" /> : <Music2 size={24} className="text-blue-300" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-blue-300">{booking.musician_name}</p>
                        <h2 className="mt-1 truncate text-lg font-bold text-white">{booking.event_name}</h2>
                        <p className="mt-1 text-sm text-slate-400">{booking.event_type} · {formatBookingDate(booking.event_date)}</p>
                      </div>
                    </div>
                    <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${bookingStatusStyles[booking.status]}`}>
                      {booking.status.replace('_', ' ')}
                    </span>
                  </header>

                  <div className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
                    <p className="rounded-xl border border-[#303642] bg-[#111827] p-3 text-slate-300"><span className="block text-xs text-slate-500">Duration</span><span className="mt-1 block">{booking.event_duration_minutes / 60} hours</span></p>
                    <p className="rounded-xl border border-[#303642] bg-[#111827] p-3 text-slate-300"><span className="block text-xs text-slate-500">Venue</span><span className="mt-1 block">{booking.venue_name}</span></p>
                    <p className="rounded-xl border border-[#303642] bg-[#111827] p-3 text-slate-300"><span className="block text-xs text-slate-500">Performance fee reference</span><span className="mt-1 block font-semibold text-white">{pesoFormatter.format(feeReference)}</span></p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-3">
                    <button type="button" aria-expanded={Boolean(expanded[booking.id])} onClick={() => setExpanded((current) => ({ ...current, [booking.id]: !current[booking.id] }))} className="inline-flex items-center gap-2 rounded-xl border border-[#303642] px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-blue-400 hover:text-blue-200">
                      {expanded[booking.id] ? 'Hide details' : 'View booking details'}
                      {expanded[booking.id] ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                    {cancellable && <button type="button" disabled={cancellingId === booking.id} onClick={() => void cancelBooking(booking)} className="inline-flex items-center gap-2 rounded-xl border border-rose-900/70 px-4 py-2.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-950/40 disabled:opacity-50"><X size={15} />{cancellingId === booking.id ? 'Cancelling…' : 'Cancel booking'}</button>}
                  </div>

                  {expanded[booking.id] && (
                    <div className="mt-5 space-y-5 border-t border-[#303642] pt-5">
                      <section>
                        <h3 className="flex items-center gap-2 text-sm font-bold text-white"><CalendarDays size={16} className="text-blue-300" /> Event details</h3>
                        <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                          <p className="text-slate-300"><span className="text-slate-500">Guests: </span>{booking.guest_count}</p>
                          <p className="text-slate-300"><span className="text-slate-500">Performance: </span>{booking.event_duration_minutes / 60} hours</p>
                          {booking.event_description && <p className="text-slate-300 sm:col-span-2">{booking.event_description}</p>}
                        </div>
                      </section>
                      <section>
                        <h3 className="flex items-center gap-2 text-sm font-bold text-white"><MapPin size={16} className="text-blue-300" /> Performance Location</h3>
                        <div className="mt-3 rounded-xl border border-[#303642] bg-[#111827] p-4 text-sm text-slate-300">
                          <p className="font-semibold text-white">{booking.venue_name}</p>
                          <p className="mt-1">{booking.venue_address}, {booking.city}, {booking.province} {booking.postal_code}</p>
                          <p className="mt-2 text-slate-400">{booking.venue_type === 'indoor' ? 'Indoor' : 'Outdoor'} event</p>
                          {booking.map_url && <a href={booking.map_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-blue-300 hover:text-blue-200">Open map <ExternalLink size={13} /></a>}
                          {booking.venue_instructions && <p className="mt-3 whitespace-pre-wrap">{booking.venue_instructions}</p>}
                        </div>
                      </section>
                      <section>
                        <h3 className="text-sm font-bold text-white">Performance fee reference</h3>
                        <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                          <p className="text-slate-300">Performance fee reference <span className="float-right">{pesoFormatter.format(feeReference)}</span></p>
                          <p className="text-slate-300">Additional charges <span className="float-right">{pesoFormatter.format(Number(booking.additional_charges))}</span></p>
                          <p className="font-semibold text-white">Fee reference total <span className="float-right">{pesoFormatter.format(total)}</span></p>
                        </div>
                        <p className="mt-3 text-sm leading-6 text-slate-400">This is the musician’s saved starting-price reference. Payment is arranged and settled directly between you and the musician outside Musibanda, by cash, e-wallet, bank transfer, or another method you both agree on.</p>
                      </section>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}

        <BookingNotifications refreshKey={refreshKey} />
      </div>
    </main>
  )
}
