import { useEffect, useState } from 'react'
import { CalendarDays, Mail, MapPin, Music2, Phone, UserRound } from 'lucide-react'
import { apiRequest } from '../../lib/api'

type Booking = {
  id: string
  event_date: string
  event_type: string
  location: string
  notes: string
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rejected'
  amount: string
  created_at: string
  customer_name: string
  customer_email: string
  customer_phone: string
}

const statusStyles: Record<Booking['status'], string> = {
  pending: 'border-amber-400/20 bg-amber-400/10 text-amber-200',
  confirmed: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200',
  completed: 'border-blue-400/20 bg-blue-400/10 text-blue-200',
  cancelled: 'border-rose-400/20 bg-rose-400/10 text-rose-200',
  rejected: 'border-rose-400/20 bg-rose-400/10 text-rose-200',
}

const eventDateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

const pesoFormatter = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
})

function formatEventDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : eventDateFormatter.format(date)
}

export default function MusicianBookings() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    apiRequest<{ bookings: Booking[] }>('/bookings/mine')
      .then(({ bookings: results }) => {
        if (active) setBookings(results)
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : 'Could not load your bookings.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <main className="min-h-[70vh] bg-[#0B0D12] px-5 py-12 text-white sm:px-8 lg:px-10 lg:py-16">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">Musician dashboard</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">My Bookings</h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          See who booked you and review the event details and request status.
        </p>

        {loading ? (
          <p role="status" className="mt-8 rounded-2xl border border-[#303642] bg-[#1B1F29] px-6 py-12 text-center text-sm text-slate-400">
            Loading your bookings…
          </p>
        ) : error ? (
          <p role="alert" className="mt-8 rounded-2xl border border-rose-900 bg-rose-950/40 px-6 py-5 text-sm text-rose-200">
            {error}
          </p>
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
                    <p className="text-xs font-semibold uppercase tracking-wide text-blue-300">Booking request</p>
                    <h2 className="mt-1 text-xl font-bold text-white">{booking.event_type}</h2>
                  </div>
                  <span className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${statusStyles[booking.status]}`}>
                    {booking.status}
                  </span>
                </header>

                <div className="mt-5 grid gap-5 md:grid-cols-[1fr_1.2fr]">
                  <section className="rounded-xl border border-[#303642] bg-[#111827] p-4">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                      <UserRound size={16} className="text-blue-300" /> Booked by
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
                      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                        <CalendarDays size={15} /> Event date
                      </p>
                      <p className="mt-2 text-sm font-semibold text-slate-200">{formatEventDate(booking.event_date)}</p>
                    </div>
                    <div className="rounded-xl border border-[#303642] bg-[#111827] p-4">
                      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                        <MapPin size={15} /> Location
                      </p>
                      <p className="mt-2 text-sm font-semibold text-slate-200">{booking.location}</p>
                    </div>
                    <div className="rounded-xl border border-[#303642] bg-[#111827] p-4 sm:col-span-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Proposed amount</p>
                      <p className="mt-2 text-sm font-semibold text-slate-200">{pesoFormatter.format(Number(booking.amount))}</p>
                    </div>
                  </section>
                </div>

                {booking.notes && (
                  <p className="mt-4 rounded-xl border border-[#303642] bg-[#111827] p-4 text-sm leading-6 text-slate-300">
                    <span className="font-semibold text-slate-200">Notes: </span>{booking.notes}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}