import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, CalendarDays, MapPin, Music2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { apiRequest, getAssetUrl } from '../../lib/api'
import { bookingEventTypes, pesoFormatter } from '../../lib/bookings'
import type { MusicianProfile } from '../../lib/musicians'

type BookingForm = {
  eventName: string
  eventType: string
  eventDate: string
  eventStartTime: string
  durationMinutes: string
  guestCount: string
  eventDescription: string
  venueName: string
  venueAddress: string
  city: string
  province: string
  postalCode: string
  mapUrl: string
  venueType: 'indoor' | 'outdoor'
  venueInstructions: string
}

const initialForm: BookingForm = {
  eventName: '',
  eventType: '',
  eventDate: '',
  eventStartTime: '',
  durationMinutes: '120',
  guestCount: '',
  eventDescription: '',
  venueName: '',
  venueAddress: '',
  city: '',
  province: '',
  postalCode: '',
  mapUrl: '',
  venueType: 'indoor',
  venueInstructions: '',
}

function localDateValue() {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 10)
}

export default function BookMusician() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [musician, setMusician] = useState<MusicianProfile | null>(null)
  const [form, setForm] = useState(initialForm)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    apiRequest<{ musician: MusicianProfile }>(`/musicians/${id}`)
      .then(({ musician: result }) => {
        if (active) setMusician(result)
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load this musician.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  function updateForm<K extends keyof BookingForm>(key: K, value: BookingForm[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (!musician) return

    const eventDateTime = new Date(`${form.eventDate}T${form.eventStartTime}:00+08:00`)
    if (!Number.isFinite(eventDateTime.getTime()) || eventDateTime <= new Date()) {
      setError('Choose a future event date and start time.')
      return
    }

    setSubmitting(true)
    try {
      await apiRequest('/bookings', {
        method: 'POST',
        body: {
          musicianId: musician.id,
          eventName: form.eventName,
          eventType: form.eventType,
          eventDate: form.eventDate,
          eventStartTime: form.eventStartTime,
          durationMinutes: Number(form.durationMinutes),
          guestCount: Number(form.guestCount),
          eventDescription: form.eventDescription,
          venueName: form.venueName,
          venueAddress: form.venueAddress,
          city: form.city,
          province: form.province,
          postalCode: form.postalCode,
          mapUrl: form.mapUrl,
          venueType: form.venueType,
          venueInstructions: form.venueInstructions,
        },
      })
      navigate('/customer/bookings', {
        state: { notice: 'Booking request sent. You will be notified when the musician responds.' },
      })
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not submit your booking request.')
    } finally {
      setSubmitting(false)
    }
  }

  const fee = Number(musician?.starting_price ?? 0)
  const deposit = Math.max(0.01, Math.round(fee * 0.3 * 100) / 100)
  const musicianImage = getAssetUrl(musician?.profile_image_url)
  const inputClass = 'mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15'
  const labelClass = 'block text-sm font-semibold text-slate-200'

  return (
    <main className="min-h-[70vh] bg-[#0B0D12] px-5 py-10 text-white sm:px-8 lg:px-10 lg:py-14">
      <div className="mx-auto max-w-6xl">
        <Link to={`/musicians/${id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-blue-300 transition hover:text-blue-200">
          <ArrowLeft size={16} /> Back to musician
        </Link>
        <header className="mt-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">Booking request</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Book a musician</h1>
          <p className="mt-3 text-sm text-slate-400">Share your event details. No payment is taken when you send a request.</p>
        </header>

        {loading ? (
          <p role="status" className="mt-8 rounded-2xl border border-[#303642] bg-[#1B1F29] p-8 text-slate-400">Loading musician details…</p>
        ) : !musician ? (
          <p role="alert" className="mt-8 rounded-2xl border border-rose-900 bg-rose-950/40 p-6 text-rose-200">{error || 'Musician profile not found.'}</p>
        ) : (
          <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <form onSubmit={submitBooking} className="space-y-6">
              {error && <p role="alert" className="rounded-xl border border-rose-900 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">{error}</p>}

              <section className="rounded-2xl border border-[#303642] bg-[#1B1F29] p-5 sm:p-7">
                <h2 className="text-lg font-bold text-white">Event information</h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <label className={labelClass}>
                    Event name
                    <input required minLength={2} maxLength={120} value={form.eventName} onChange={(e) => updateForm('eventName', e.target.value)} className={inputClass} placeholder="e.g. Ana and Mark’s wedding" />
                  </label>
                  <label className={labelClass}>
                    Event type
                    <select required value={form.eventType} onChange={(e) => updateForm('eventType', e.target.value)} className={inputClass}>
                      <option value="">Select an event type</option>
                      {bookingEventTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                    </select>
                  </label>
                  <label className={labelClass}>
                    Event date
                    <input required type="date" min={localDateValue()} value={form.eventDate} onChange={(e) => updateForm('eventDate', e.target.value)} className={inputClass} />
                  </label>
                  <label className={labelClass}>
                    Start time (Philippine time)
                    <input required type="time" value={form.eventStartTime} onChange={(e) => updateForm('eventStartTime', e.target.value)} className={inputClass} />
                  </label>
                  <label className={labelClass}>
                    Performance duration
                    <select required value={form.durationMinutes} onChange={(e) => updateForm('durationMinutes', e.target.value)} className={inputClass}>
                      {[60, 90, 120, 180, 240, 300, 360, 480, 600, 720].map((minutes) => (
                        <option key={minutes} value={minutes}>{minutes % 60 ? `${minutes / 60} hours` : `${minutes / 60} ${minutes === 60 ? 'hour' : 'hours'}`}</option>
                      ))}
                    </select>
                  </label>
                  <label className={labelClass}>
                    Expected guests
                    <input required type="number" min={1} max={100000} step={1} value={form.guestCount} onChange={(e) => updateForm('guestCount', e.target.value)} className={inputClass} placeholder="e.g. 80" />
                  </label>
                  <label className={`${labelClass} sm:col-span-2`}>
                    Additional event description <span className="font-normal text-slate-500">(optional)</span>
                    <textarea maxLength={2000} rows={4} value={form.eventDescription} onChange={(e) => updateForm('eventDescription', e.target.value)} className={inputClass} placeholder="Tell the musician about your event, preferred songs, and schedule." />
                  </label>
                </div>
              </section>

              <section className="rounded-2xl border border-[#303642] bg-[#1B1F29] p-5 sm:p-7">
                <h2 className="text-lg font-bold text-white">Performance Location</h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <label className={labelClass}>
                    Venue or establishment name
                    <input required minLength={2} maxLength={160} value={form.venueName} onChange={(e) => updateForm('venueName', e.target.value)} className={inputClass} placeholder="Venue name" />
                  </label>
                  <label className={labelClass}>
                    Indoor or outdoor
                    <select value={form.venueType} onChange={(e) => updateForm('venueType', e.target.value as BookingForm['venueType'])} className={inputClass}>
                      <option value="indoor">Indoor</option>
                      <option value="outdoor">Outdoor</option>
                    </select>
                  </label>
                  <label className={`${labelClass} sm:col-span-2`}>
                    Complete venue address
                    <input required minLength={5} maxLength={300} value={form.venueAddress} onChange={(e) => updateForm('venueAddress', e.target.value)} className={inputClass} placeholder="Street, building, barangay" />
                  </label>
                  <label className={labelClass}>
                    City or municipality
                    <input required minLength={2} maxLength={120} value={form.city} onChange={(e) => updateForm('city', e.target.value)} className={inputClass} placeholder="City or municipality" />
                  </label>
                  <label className={labelClass}>
                    Province
                    <input required minLength={2} maxLength={120} value={form.province} onChange={(e) => updateForm('province', e.target.value)} className={inputClass} placeholder="Province" />
                  </label>
                  <label className={labelClass}>
                    Postal code <span className="font-normal text-slate-500">(optional)</span>
                    <input maxLength={20} value={form.postalCode} onChange={(e) => updateForm('postalCode', e.target.value)} className={inputClass} placeholder="Postal code" />
                  </label>
                  <label className={labelClass}>
                    Google Maps link <span className="font-normal text-slate-500">(optional)</span>
                    <input type="url" maxLength={2048} value={form.mapUrl} onChange={(e) => updateForm('mapUrl', e.target.value)} className={inputClass} placeholder="https://maps.google.com/…" />
                  </label>
                  <label className={`${labelClass} sm:col-span-2`}>
                    Special venue instructions <span className="font-normal text-slate-500">(optional)</span>
                    <textarea maxLength={1000} rows={3} value={form.venueInstructions} onChange={(e) => updateForm('venueInstructions', e.target.value)} className={inputClass} placeholder="Parking, load-in, sound check, or access details." />
                  </label>
                </div>
              </section>

              <button type="submit" disabled={submitting || fee <= 0} className="w-full rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                {submitting ? 'Sending request…' : 'Send booking request'}
              </button>
              {fee <= 0 && <p role="status" className="text-sm text-amber-200">This musician has not set a starting price, so booking requests are unavailable.</p>}
            </form>

            <aside className="overflow-hidden rounded-2xl border border-[#303642] bg-[#1B1F29] lg:sticky lg:top-28">
              <div className="grid min-h-48 place-items-center bg-[#111827]">
                {musicianImage ? (
                  <img src={musicianImage} alt={`${musician.stage_name} profile`} className="max-h-64 w-full object-contain" />
                ) : <Music2 size={48} className="text-blue-400/70" />}
              </div>
              <div className="p-5">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-blue-300"><CalendarDays size={14} /> Selected musician</p>
                <h2 className="mt-2 text-xl font-bold text-white">{musician.stage_name}</h2>
                <p className="mt-2 flex items-center gap-2 text-sm text-slate-400"><MapPin size={15} />{musician.city}</p>
                {musician.genres.length > 0 && <p className="mt-3 text-xs leading-5 text-slate-300">{musician.genres.join(' · ')}</p>}
                <p className="mt-4 line-clamp-4 text-sm leading-6 text-slate-400">{musician.bio || 'No biography provided.'}</p>
                <div className="mt-5 border-t border-[#303642] pt-4 text-sm">
                  <div className="flex justify-between gap-3 text-slate-300"><span>Performance fee</span><span>{pesoFormatter.format(fee)}</span></div>
                  <div className="mt-2 flex justify-between gap-3 text-slate-400"><span>Additional charges</span><span>{pesoFormatter.format(0)}</span></div>
                  <div className="mt-3 flex justify-between gap-3 border-t border-[#303642] pt-3 font-bold text-white"><span>Total</span><span>{pesoFormatter.format(fee)}</span></div>
                  <div className="mt-3 flex justify-between gap-3 text-slate-300"><span>Required deposit (30%)</span><span>{pesoFormatter.format(deposit)}</span></div>
                  <div className="mt-2 flex justify-between gap-3 text-slate-400"><span>Remaining balance</span><span>{pesoFormatter.format(Math.max(0, fee - deposit))}</span></div>
                </div>
                <p className="mt-4 text-xs leading-5 text-slate-500">The deposit is only due if the musician accepts. Payments use manual reference submission and require administrator verification.</p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  )
}
