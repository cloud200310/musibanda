import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowRight, MapPin, Music2, Search, SlidersHorizontal } from 'lucide-react'
import PhilippineLocationPicker from '../../components/PhilippineLocationPicker'
import SearchableMultiSelect from '../../components/SearchableMultiSelect'
import { eventCategories } from '../../lib/events'
import type { PhilippineLocationSelection } from '../../lib/philippineLocations'
import { musicGenres, type MusicianProfile } from '../../lib/musicians'
import { apiRequest, getAssetUrl } from '../../lib/api'

const pesoFormatter = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
})

export default function BrowseMusicians() {
  const [searchParams, setSearchParams] = useSearchParams()
  const filtersKey = searchParams.toString()
  const [filtersOpen, setFiltersOpen] = useState(() => Boolean(filtersKey))
  const [musicians, setMusicians] = useState<MusicianProfile[]>([])
  const [loadedFiltersKey, setLoadedFiltersKey] = useState<string | null>(null)
  const [error, setError] = useState('')
  const loading = loadedFiltersKey !== filtersKey

  useEffect(() => {
    let active = true
    const query = filtersKey ? `?${filtersKey}` : ''
    apiRequest<{ musicians: MusicianProfile[] }>(`/musicians${query}`)
      .then(({ musicians: results }) => {
        if (active) {
          setMusicians(results)
          setError('')
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load musicians.')
      })
      .finally(() => {
        if (active) setLoadedFiltersKey(filtersKey)
      })
    return () => {
      active = false
    }
  }, [filtersKey])

  return (
    <main className="min-h-[70vh] bg-[#0B0D12] px-5 py-12 text-white sm:px-8 lg:px-10 lg:py-16">
      <div className="mx-auto max-w-7xl">
        <header className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">Find your sound</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-white sm:text-5xl">Discover Musicians &amp; Bands</h1>
          <p className="mt-4 text-base leading-7 text-slate-400">Find the perfect musicians for your next event.</p>
        </header>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm text-slate-400">
            {loading ? 'Loading musicians…' : error ? 'Musicians could not be loaded.' : `Showing ${musicians.length} musician${musicians.length === 1 ? '' : 's'}`}
          </p>
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="musician-search-filters"
            onClick={() => setFiltersOpen((open) => !open)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#303642] bg-[#1B1F29] px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-blue-400 hover:text-blue-200"
          >
            <SlidersHorizontal size={16} />
            Filters
            <ArrowDown size={14} className={`transition-transform ${filtersOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {filtersOpen && (
          <div id="musician-search-filters">
            <SearchFilters key={filtersKey} filtersKey={filtersKey} onApply={setSearchParams} />
          </div>
        )}

        <div className="mt-8">
          {loading ? (
            <p role="status" className="rounded-2xl border border-[#303642] bg-[#1B1F29] px-6 py-12 text-center text-sm text-slate-400">Loading musicians…</p>
          ) : error ? (
            <p role="alert" className="rounded-2xl border border-rose-900 bg-rose-950/40 px-6 py-5 text-sm text-rose-200">{error}</p>
          ) : musicians.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#303642] bg-[#111827] px-6 py-14 text-center">
              <Music2 size={30} className="mx-auto text-slate-500" />
              <p className="mt-4 font-semibold text-white">No musicians found for your selected filters.</p>
              <p className="mt-2 text-sm text-slate-400">Search filters match details saved by each musician; they do not set a musician’s location or rate. A listing needs at least one genre and a city or municipality; a short bio is optional. A saved starting price is needed to match a price range. Ask the musician to complete and save My Profile, then match your filters to those details.</p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {musicians.map((musician) => (
                <article key={musician.id} className="overflow-hidden rounded-2xl border border-[#303642] bg-[#1B1F29] transition duration-200 hover:-translate-y-1 hover:border-blue-500/50 hover:shadow-xl hover:shadow-black/20">
                  <div className="relative grid aspect-[1.65] place-items-center overflow-hidden bg-[#111827]">
                    {getAssetUrl(musician.profile_image_url) ? <img src={getAssetUrl(musician.profile_image_url) ?? undefined} alt={`${musician.stage_name} profile`} loading="lazy" className="h-full w-full object-cover" /> : <Music2 size={48} className="text-blue-400/70" />}
                    {musician.genres.length > 0 && <span className="absolute bottom-3 left-3 rounded-full border border-white/10 bg-[#0B0D12]/85 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">{musician.genres.slice(0, 3).join(' · ')}</span>}
                  </div>
                  <div className="p-5">
                    <h2 className="text-lg font-bold text-white">{musician.stage_name}</h2>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-400"><MapPin size={15} />{musician.city ? `${musician.city}, Philippines` : 'Location not provided'}</p>
                    <p className="mt-4 min-h-10 line-clamp-3 text-sm leading-5 text-slate-300">{musician.bio || 'This musician has not added a description yet.'}</p>
                    {musician.bio && <Link to={`/musicians/${musician.id}`} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-blue-300 transition hover:text-blue-200">Read more <ArrowRight size={13} /></Link>}
                    {musician.event_types.length > 0 && <p className="mt-3 text-xs text-slate-400">Events: {musician.event_types.slice(0, 3).join(' · ')}</p>}
                    <p className="mt-4 text-sm font-semibold text-white">{musician.starting_price !== null ? `From ${pesoFormatter.format(Number(musician.starting_price))}` : 'Contact for rates'}</p>
                    <div className="mt-5 grid grid-cols-2 gap-2">
                      <Link to={`/musicians/${musician.id}`} className="rounded-xl border border-[#303642] px-3 py-2.5 text-center text-xs font-bold text-slate-200 transition hover:border-blue-400 hover:text-blue-300">View Profile</Link>
                      <button type="button" disabled title="Booking requests are not available yet." className="cursor-not-allowed rounded-xl bg-blue-600/20 px-3 py-2.5 text-xs font-bold text-blue-200/60">Book Now</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  )
}

function SearchFilters({ filtersKey, onApply }: {
  filtersKey: string
  onApply: (params: URLSearchParams) => void
}) {
  const initialParams = new URLSearchParams(filtersKey)
  const selectedGenres = initialParams.get('genres')
  const legacyGenre = initialParams.get('genre')
  const [draft, setDraft] = useState({
    search: initialParams.get('search') ?? '',
    event: initialParams.get('event') ?? '',
    genres: selectedGenres ? selectedGenres.split(',').filter(Boolean) : legacyGenre ? [legacyGenre] : [],
    location: initialParams.get('location') ?? '',
    regionCode: initialParams.get('regionCode') ?? '',
    provinceCode: initialParams.get('provinceCode') ?? '',
    cityMunicipalityCode: initialParams.get('cityMunicipalityCode') ?? '',
    minPrice: initialParams.get('minPrice') ?? '',
    maxPrice: initialParams.get('maxPrice') ?? '',
    sort: initialParams.get('sort') ?? 'name',
  })

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const params = new URLSearchParams()
    if (draft.search.trim()) params.set('search', draft.search.trim())
    if (draft.event.trim()) params.set('event', draft.event.trim())
    if (draft.genres.length) params.set('genres', draft.genres.join(','))
    if (draft.location.trim()) params.set('location', draft.location.trim())
    if (draft.regionCode) params.set('regionCode', draft.regionCode)
    if (draft.provinceCode) params.set('provinceCode', draft.provinceCode)
    if (draft.cityMunicipalityCode) params.set('cityMunicipalityCode', draft.cityMunicipalityCode)
    if (draft.minPrice.trim()) params.set('minPrice', draft.minPrice.trim())
    if (draft.maxPrice.trim()) params.set('maxPrice', draft.maxPrice.trim())
    if (draft.sort) params.set('sort', draft.sort)
    onApply(params)
  }

  return (
    <form onSubmit={submitFilters} className="mt-4 grid gap-3 rounded-2xl border border-[#303642] bg-[#1B1F29] p-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs font-semibold text-slate-300">
            Musician or band
            <span className="relative mt-2 block">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} maxLength={120} placeholder="Search by name" className="w-full rounded-xl border border-[#303642] bg-[#111827] py-3 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15" />
            </span>
          </label>
          <label className="text-xs font-semibold text-slate-300">
            Event type
            <select value={draft.event} onChange={(event) => setDraft({ ...draft, event: event.target.value })} className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-3 py-3 text-sm text-white outline-none focus:border-blue-500">
              <option value="">All event types</option>
              {eventCategories.map((event) => <option key={event} value={event}>{event}</option>)}
            </select>
          </label>
          <div>
            <SearchableMultiSelect
              label="Music genres"
              values={draft.genres}
              options={musicGenres.map((genre) => ({ value: genre, label: genre }))}
              placeholder="Search and select genres"
              onChange={(genres) => setDraft({ ...draft, genres })}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <PhilippineLocationPicker
              value={{
                regionCode: draft.regionCode,
                provinceCode: draft.provinceCode,
                cityMunicipalityCode: draft.cityMunicipalityCode,
                city: draft.location,
              }}
              onChange={(location: PhilippineLocationSelection) => setDraft({
                ...draft,
                location: location.city,
                regionCode: location.regionCode,
                provinceCode: location.provinceCode,
                cityMunicipalityCode: location.cityMunicipalityCode,
              })}
            />
          </div>
          <fieldset className="text-xs font-semibold text-slate-300">
            <legend>Starting price range (PHP)</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label>
                <span className="sr-only">Minimum price</span>
                <input type="number" min="0" max="100000000" value={draft.minPrice} onChange={(event) => setDraft({ ...draft, minPrice: event.target.value })} placeholder="Min" className="w-full rounded-xl border border-[#303642] bg-[#111827] px-3 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15" />
              </label>
              <label>
                <span className="sr-only">Maximum price</span>
                <input type="number" min="0" max="100000000" value={draft.maxPrice} onChange={(event) => setDraft({ ...draft, maxPrice: event.target.value })} placeholder="Max" className="w-full rounded-xl border border-[#303642] bg-[#111827] px-3 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15" />
              </label>
            </div>
          </fieldset>
          <label className="text-xs font-semibold text-slate-300">
            Sort by
            <select value={draft.sort} onChange={(event) => setDraft({ ...draft, sort: event.target.value })} className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-3 py-3 text-sm text-white outline-none focus:border-blue-500">
              <option value="name">Name</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </label>
          <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-3">
            <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-500">Apply filters <ArrowRight size={16} /></button>
            <button type="button" onClick={() => onApply(new URLSearchParams())} className="rounded-xl border border-[#303642] px-5 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/5">Clear</button>
          </div>
    </form>
  )
}