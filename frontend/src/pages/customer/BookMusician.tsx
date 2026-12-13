import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, CalendarDays, Clock3, MapPin, Music2, UserRound } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { apiRequest, getAssetUrl } from '../../lib/api'
import { bookingEventTypes, pesoFormatter } from '../../lib/bookings'
import type { MusicianProfile } from '../../lib/musicians'
import { getUserDisplayName } from '../../lib/users'

type BookingForm = {
  eventType: string
  eventDate: string
  startTime: string
  duration: string
  street: string
  barangay: string
  cityMunicipality: string
  province: string
  postalCode: string
  eventDetails: string
}

const initialForm: BookingForm = {
  eventType: '',
  eventDate: '',
  startTime: '',
  duration: '2',
  street: '',
  barangay: '',
  cityMunicipality: '',
  province: '',
  postalCode: '',
  eventDetails: '',
}

function localDateValue() {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 10)
}

export default function BookMusician() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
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

    const eventDateTime = new Date(`${form.eventDate}T${form.startTime}:00+08:00`)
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
          eventType: form.eventType || undefined,
          eventDate: form.eventDate,
          startTime: form.startTime,
          duration: Number(form.duration),
          street: form.street.trim(),
          barangay: form.barangay.trim(),
          cityMunicipality: form.cityMunicipality.trim(),
          province: form.province.trim(),
          postalCode: form.postalCode.trim() || null,
          eventDetails: form.eventDetails.trim(),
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
  const musicianImage = getAssetUrl(musician?.profile_image_url)
  const inputClass = 'mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15'
  const labelClass = 'block text-sm font-semibold text-slate-200'

  return (
    <main className="min-h-[70vh] bg-[#0B0D12] px-5 py-10 text-white sm:px-8 lg:px-10 lg:py-14">
      <div className="mx-auto max-w-3xl">
        <Link to={`/musicians/${id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-blue-300 transition hover:text-blue-200">
          <ArrowLeft size={16} /> Back to musician
        </Link>
        <header className="mt-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">Request a booking</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Request a Booking</h1>
          {musician && <p className="mt-3 text-sm leading-6 text-slate-400">Send a booking request to {musician.stage_name}. They’ll review your event details and coordinate payment directly with you.</p>}
        </header>

        {loading ? (
          <p role="status" className="mt-8 rounded-2xl border border-[#303642] bg-[#1B1F29] p-8 text-slate-400">Loading musician details…</p>
        ) : !musician ? (
          <p role="alert" className="mt-8 rounded-2xl border border-rose-900 bg-rose-950/40 p-6 text-rose-200">{error || 'Musician profile not found.'}</p>
        ) : (
          <div className="mt-7 space-y-5">
            {error && <p role="alert" className="rounded-xl border border-rose-900 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">{error}</p>}

            <section aria-label="Selected musician and starting fee" className="flex items-center gap-4 rounded-2xl border border-[#303642] bg-[#1B1F29] p-4 sm:p-5">
              <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#111827]">
                {musicianImage ? <img src={musicianImage} alt="" className="h-full w-full object-cover" /> : <Music2 size={26} className="text-blue-300" />}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-bold text-white">{musician.stage_name}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-400"><MapPin size={14} />{[musician.city_municipality, musician.province].filter(Boolean).join(', ')}</p>
                {musician.genres.length > 0 && <p className="mt-1 truncate text-xs text-slate-400">{musician.genres.join(' · ')}</p>}
              </div>
              <div className="shrink-0 border-l border-[#303642] pl-4 text-right">
                <p className="text-xs text-slate-400">Starting Performance Fee</p>
                <p className="mt-1 font-bold text-white">{fee > 0 ? pesoFormatter.format(fee) : 'Contact for rates'}</p>
              </div>
            </section>

            <form onSubmit={submitBooking} className="space-y-5 rounded-2xl border border-[#303642] bg-[#1B1F29] p-5 sm:p-7">
              <div className="flex items-start gap-3 rounded-xl border border-[#303642] bg-[#111827] px-4 py-3">
                <UserRound size={16} className="mt-0.5 shrink-0 text-blue-300" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">Booking as {user ? getUserDisplayName(user) : 'your account'}</p>
                  <p className="mt-1 truncate text-xs text-slate-400">{[user?.email, user?.contactNumber].filter(Boolean).join(' · ')}</p>
                </div>
              </div>

              <label className={labelClass}>
                Event Date
                <span className="relative block">
                  <CalendarDays size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input required type="date" min={localDateValue()} value={form.eventDate} onChange={(event) => updateForm('eventDate', event.target.value)} className={`${inputClass} pl-10`} />
                </span>
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>
                  Start Time
                  <span className="relative block">
                    <Clock3 size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input required type="time" value={form.startTime} onChange={(event) => updateForm('startTime', event.target.value)} className={`${inputClass} pl-10`} />
                  </span>
                </label>
                <label className={labelClass}>
                  Duration (hours)
                  <select required value={form.duration} onChange={(event) => updateForm('duration', event.target.value)} className={inputClass}>
                    {[0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12].map((hours) => (
                      <option key={hours} value={hours}>{hours} {hours === 1 ? 'hour' : 'hours'}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className={labelClass}>
                Street
                <input required maxLength={150} value={form.street} onChange={(event) => updateForm('street', event.target.value)} className={inputClass} placeholder="Street address" />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>
                  Barangay
                  <input required maxLength={100} value={form.barangay} onChange={(event) => updateForm('barangay', event.target.value)} className={inputClass} placeholder="Barangay" />
                </label>
                <label className={labelClass}>
                  City or municipality
                  <input required minLength={2} maxLength={100} value={form.cityMunicipality} onChange={(event) => updateForm('cityMunicipality', event.target.value)} className={inputClass} placeholder="City or municipality" />
                </label>
                <label className={labelClass}>
                  Province
                  <input required minLength={2} maxLength={100} value={form.province} onChange={(event) => updateForm('province', event.target.value)} className={inputClass} placeholder="Province" />
                </label>
                <label className={labelClass}>
                  Postal code <span className="font-normal text-slate-400">(optional)</span>
                  <input maxLength={20} value={form.postalCode} onChange={(event) => updateForm('postalCode', event.target.value)} className={inputClass} placeholder="Postal code" />
                </label>
              </div>

              <label className={labelClass}>
                Event / Gig Type <span className="font-normal text-slate-400">(optional)</span>
                <select value={form.eventType} onChange={(event) => updateForm('eventType', event.target.value)} className={inputClass}>
                  <option value="">Select a type (optional)</option>
                  {bookingEventTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
              </label>

              <label className={labelClass}>
                Event Details / Notes <span className="font-normal text-slate-400">(optional)</span>
                <textarea maxLength={2000} rows={4} value={form.eventDetails} onChange={(event) => updateForm('eventDetails', event.target.value)} className={inputClass} placeholder="Add the event name, preferred songs, or any special instructions." />
              </label>

              <button type="submit" disabled={submitting || fee <= 0} className="w-full rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                {submitting ? 'Sending request…' : 'Send booking request'}
              </button>
              {fee <= 0 && <p role="status" className="text-sm text-amber-200">This musician has not set a starting price, so booking requests are unavailable.</p>}
            </form>
          </div>
        )}
      </div>
    </main>
  )
}
