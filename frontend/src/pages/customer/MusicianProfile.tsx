import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin, Music2 } from 'lucide-react'
import { apiRequest, getAssetUrl } from '../../lib/api'
import type { MusicianProfile } from '../../lib/musicians'

const pesoFormatter = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
})

export default function MusicianProfilePage() {
  const { id } = useParams()
  const musicianId = id ?? ''
  const [musician, setMusician] = useState<MusicianProfile | null>(null)
  const [loadedId, setLoadedId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const loading = loadedId !== musicianId

  useEffect(() => {
    let active = true
    apiRequest<{ musician: MusicianProfile }>(`/musicians/${musicianId}`)
      .then(({ musician: result }) => {
        if (active) {
          setMusician(result)
          setError('')
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load this musician profile.')
      })
      .finally(() => {
        if (active) setLoadedId(musicianId)
      })
    return () => {
      active = false
    }
  }, [musicianId])

  return (
    <main className="min-h-[70vh] bg-[#0B0D12] px-5 py-12 text-white sm:px-8 lg:px-10">
      <div className="mx-auto max-w-5xl">
        <Link to="/musicians" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-300 transition hover:text-blue-200"><ArrowLeft size={16} /> Back to musicians</Link>
        {loading ? <p role="status" className="mt-8 rounded-2xl border border-[#303642] bg-[#1B1F29] p-8 text-slate-400">Loading musician profile…</p> : error ? (
          <p role="alert" className="mt-8 rounded-2xl border border-rose-900 bg-rose-950/40 p-6 text-rose-200">{error}</p>
        ) : musician ? (
          <article className="mt-8 overflow-hidden rounded-3xl border border-[#303642] bg-[#1B1F29]">
            <div className="grid min-h-64 place-items-center bg-[#111827] sm:min-h-80">
              {getAssetUrl(musician.profile_image_url) ? <img src={getAssetUrl(musician.profile_image_url) ?? undefined} alt={`${musician.stage_name} profile`} className="h-full max-h-[28rem] w-full object-cover" /> : <Music2 size={64} className="text-blue-400/70" />}
            </div>
            <div className="p-6 sm:p-10">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">Musician profile</p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">{musician.stage_name}</h1>
              <p className="mt-3 flex items-center gap-2 text-sm text-slate-400"><MapPin size={16} />{musician.city || 'Location not provided'}</p>
              {musician.genres.length > 0 && <div className="mt-5 flex flex-wrap gap-2">{musician.genres.map((genre) => <span key={genre} className="rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-200">{genre}</span>)}</div>}
              <p className="mt-7 whitespace-pre-wrap text-sm leading-7 text-slate-300">{musician.bio || 'This musician has not added a description yet.'}</p>
              {musician.event_types.length > 0 && <section className="mt-7"><h2 className="text-sm font-bold text-white">Available for</h2><p className="mt-2 text-sm text-slate-400">{musician.event_types.join(' · ')}</p></section>}
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#303642] bg-[#111827] p-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Starting price</p>
                  <p className="mt-1 text-xl font-bold text-white">{musician.starting_price ? pesoFormatter.format(Number(musician.starting_price)) : 'Contact for rates'}</p>
                </div>
                <button type="button" disabled title="Booking requests are not available yet." className="cursor-not-allowed rounded-xl bg-blue-600/30 px-5 py-3 text-sm font-bold text-blue-100/60">Book Now</button>
              </div>
            </div>
          </article>
        ) : null}
      </div>
    </main>
  )
}
