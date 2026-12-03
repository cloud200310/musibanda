import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  AudioLines,
  CalendarDays,
  Check,
  Disc3,
  Guitar,
  Headphones,
  Heart,
  Mic2,
  Music2,
  Search,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import PhilippineLocationPicker from '../../components/PhilippineLocationPicker'
import SearchableMultiSelect from '../../components/SearchableMultiSelect'
import { useAuth } from '../../auth/useAuth'
import { apiRequest, getAssetUrl } from '../../lib/api'
import { eventCategories, getBrowseMusiciansUrl } from '../../lib/events'
import { emptyPhilippineLocation, type PhilippineLocationSelection } from '../../lib/philippineLocations'
import { musicGenres, type MusicianProfile } from '../../lib/musicians'

const genres: { name: string; caption: string; icon: LucideIcon }[] = [
  { name: 'Acoustic', caption: 'Easygoing & intimate', icon: Guitar },
  { name: 'Pop', caption: 'Songs everyone knows', icon: Disc3 },
  { name: 'Rock', caption: 'Turn up the energy', icon: AudioLines },
  { name: 'Jazz', caption: 'Smooth, timeless sets', icon: Music2 },
  { name: 'Classical', caption: 'A graceful touch', icon: Mic2 },
  { name: 'R&B', caption: 'Soulful live vocals', icon: Heart },
  { name: 'OPM', caption: 'Local songs, loved', icon: Headphones },
  { name: 'Worship', caption: 'Music with meaning', icon: Sparkles },
]

const steps = [
  {
    number: '01',
    title: 'Discover',
    description: 'Browse real musician profiles by genre, location, and event type.',
    icon: Search,
  },
  {
    number: '02',
    title: 'Compare',
    description: 'Review performer genres, event availability, and starting rates before you decide.',
    icon: CalendarDays,
  },
  {
    number: '03',
    title: 'Plan',
    description: 'Find a sound that fits your occasion and plan your celebration with confidence.',
    icon: Music2,
  },
]

const benefits = [
  'Find talent that fits your event and your taste',
  'Review starting rates shared by musicians',
  'Filter performers by event type and location',
  'Compare profile details before you decide',
]

function Home() {
  const [query, setQuery] = useState('')
  const [location, setLocation] = useState<PhilippineLocationSelection>(emptyPhilippineLocation)
  const [selectedGenres, setSelectedGenres] = useState<string[]>([])
  const [eventType, setEventType] = useState('')
  const [featuredResult, setFeaturedResult] = useState<{
    userId: string
    musicians: MusicianProfile[]
    error?: string
  } | null>(null)
  const featuredCarouselRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const featuredLoading = authLoading || Boolean(user && featuredResult?.userId !== user.id)
  const featuredMusicians = user && featuredResult?.userId === user.id ? featuredResult.musicians : []
  const featuredError = user && featuredResult?.userId === user.id ? featuredResult.error : undefined

  useEffect(() => {
    if (authLoading) return
    if (!user) return

    let active = true
    apiRequest<{ musicians: MusicianProfile[] }>('/musicians')
      .then(({ musicians }) => {
        if (active) {
          setFeaturedResult({ userId: user.id, musicians: musicians.slice(0, 12) })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setFeaturedResult({
            userId: user.id,
            musicians: [],
            error: error instanceof Error ? error.message : 'Could not load featured musicians.',
          })
        }
      })

    return () => {
      active = false
    }
  }, [authLoading, user])

  const searchMusicians = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    navigate(getBrowseMusiciansUrl({
      search: query,
      location: location.city,
      regionCode: location.regionCode,
      provinceCode: location.provinceCode,
      cityMunicipalityCode: location.cityMunicipalityCode,
      genres: selectedGenres.join(','),
      event: eventType,
    }))
  }

  const filterByGenre = (genre: string) => {
    navigate(getBrowseMusiciansUrl({ genre }))
  }

  const scrollFeaturedMusicians = (direction: -1 | 1) => {
    featuredCarouselRef.current?.scrollBy({
      left: featuredCarouselRef.current.clientWidth * direction * 0.8,
      behavior: 'smooth',
    })
  }

  return (
    <main>
      <section className="relative isolate overflow-hidden bg-[#0B0D12] text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-20 bg-cover bg-center"
          style={{
            backgroundImage:
              'url("https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=2200&q=90")',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0B0D12] via-[#0B0D12]/90 to-[#0B0D12]/35"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0B0D12]/80 via-transparent to-[#0B0D12]/25" />

        <div className="mx-auto grid min-h-[650px] max-w-7xl items-center gap-12 px-5 pb-20 pt-20 sm:px-8 sm:pb-24 lg:min-h-[690px] lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:py-28">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-200/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.17em] text-amber-200">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
              Live music, made personal
            </div>
            <h1 className="mt-7 font-serif text-5xl font-medium leading-[1.08] tracking-tight text-white sm:text-6xl lg:text-7xl">
              Find the perfect musician{' '}
              <span className="italic text-amber-300">for your event.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-white/70 sm:text-lg sm:leading-8">
              Discover talented local musicians and book the perfect live entertainment for your
              special occasion.
            </p>

            <form
              onSubmit={searchMusicians}
              className="mt-9 grid gap-3 rounded-2xl border border-white/10 bg-[#1B1F29] p-3 shadow-2xl shadow-black/20 sm:grid-cols-2 sm:items-center"
            >
              <label className="flex min-w-0 items-center gap-3 px-3 py-2">
                <Search size={19} className="shrink-0 text-slate-400" aria-hidden="true" />
                <span className="sr-only">Search by musician or genre</span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Musician or genre"
                  className="min-w-0 flex-1 border-0 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:ring-0"
                />
              </label>
              <div className="border-t border-white/10 px-3 py-3 sm:col-span-2">
                <PhilippineLocationPicker value={location} onChange={setLocation} />
              </div>
              <div className="px-3 py-2">
                <SearchableMultiSelect
                  label="Music genres"
                  values={selectedGenres}
                  options={musicGenres.map((genre) => ({ value: genre, label: genre }))}
                  placeholder="Search and select genres"
                  onChange={setSelectedGenres}
                />
              </div>
              <label className="flex items-center gap-3 border-t border-white/10 px-3 py-3 sm:py-2 lg:border-l lg:border-t-0">
                <CalendarDays size={19} className="shrink-0 text-slate-400" aria-hidden="true" />
                <span className="sr-only">Filter by event type</span>
                <select value={eventType} onChange={(inputEvent) => setEventType(inputEvent.target.value)} className="w-full min-w-0 cursor-pointer border-0 bg-transparent text-sm text-white outline-none focus:ring-0">
                  <option value="" className="bg-[#1B1F29]">Any event type</option>
                  {eventCategories.map((event) => <option key={event} value={event} className="bg-[#1B1F29]">{event}</option>)}
                </select>
              </label>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 py-3.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-300"
              >
                Search <ArrowRight size={17} />
              </button>
            </form>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-white/65 sm:text-sm">
              <span className="inline-flex items-center gap-2">
                <Check size={16} className="text-amber-300" /> Local talent
              </span>
              <span className="inline-flex items-center gap-2">
                <Check size={16} className="text-amber-300" /> Real musician profiles
              </span>
              <span className="inline-flex items-center gap-2">
                <Check size={16} className="text-amber-300" /> Made for your moment
              </span>
            </div>
          </div>

          <div className="relative hidden min-h-[420px] items-center justify-center lg:flex">
            <div className="absolute right-4 top-4 h-72 w-72 rounded-full border border-white/15" />
            <div className="absolute right-12 top-12 h-56 w-56 rounded-full border border-amber-300/25" />
            <div className="relative h-[390px] w-[340px] rotate-2 overflow-hidden rounded-[170px_170px_32px_32px] border border-white/20 shadow-2xl shadow-black/40">
              <img
                src="https://images.unsplash.com/photo-1501612780327-45045538702b?auto=format&fit=crop&w=1000&q=90"
                alt="Singer performing beneath golden stage lights"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
              <div className="absolute bottom-7 left-7 right-7">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-200">
                  The right sound
                </p>
                <p className="mt-2 font-serif text-2xl text-white">For your kind of occasion.</p>
              </div>
            </div>
          </div>
        </div>

        <a
          href="#genres"
          className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-white/55 transition hover:text-white lg:inline-flex"
        >
          Explore <ArrowDown size={14} />
        </a>
      </section>

      <section id="genres" className="scroll-mt-24 bg-stone-50 px-5 py-20 sm:px-8 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700">Find your sound</p>
              <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                What does your event sound like?
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-slate-500">
              From a relaxed acoustic set to a dance-floor favorite, start with the genre that feels
              right.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
            {genres.map(({ name, caption, icon: Icon }) => (
              <button
                key={name}
                type="button"
                onClick={() => filterByGenre(name)}
                className="group rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm transition duration-200 hover:-translate-y-1 hover:border-amber-300 hover:shadow-lg hover:shadow-slate-900/5 sm:p-6"
              >
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-amber-50 text-amber-800 transition group-hover:bg-amber-400 group-hover:text-slate-950">
                  <Icon size={21} strokeWidth={1.8} />
                </span>
                <span className="mt-5 block text-base font-bold text-slate-900">{name}</span>
                <span className="mt-1 block text-xs text-slate-500">{caption}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section id="featured" className="scroll-mt-24 bg-[#0B0D12] px-5 py-20 text-white sm:px-8 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">A first listen</p>
              <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Featured Musicians &amp; Bands
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
                Discover performers who have joined the Musibanda community.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link to="/musicians" className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-500">
                Browse all <ArrowRight size={16} />
              </Link>
              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label="Previous featured musicians"
                  onClick={() => scrollFeaturedMusicians(-1)}
                  className="grid h-11 w-11 place-items-center rounded-full border border-[#303642] bg-[#1B1F29] text-white transition hover:border-blue-400 hover:text-blue-300"
                >
                  <ArrowLeft size={18} />
                </button>
                <button
                  type="button"
                  aria-label="Next featured musicians"
                  onClick={() => scrollFeaturedMusicians(1)}
                  className="grid h-11 w-11 place-items-center rounded-full border border-[#303642] bg-[#1B1F29] text-white transition hover:border-blue-400 hover:text-blue-300"
                >
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          </div>

          {authLoading || featuredLoading ? (
            <p role="status" className="mt-8 rounded-2xl border border-[#303642] bg-[#1B1F29] px-6 py-10 text-center text-sm text-slate-400">
              Loading featured musicians…
            </p>
          ) : !user ? (
            <div className="mt-8 rounded-2xl border border-[#303642] bg-[#1B1F29] px-6 py-10 text-center">
              <p className="text-sm text-slate-300">Sign in to discover musician profiles from the Musibanda community.</p>
              <Link to="/login" state={{ from: '/' }} className="mt-4 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-500">
                Sign in
              </Link>
            </div>
          ) : featuredError ? (
            <p role="alert" className="mt-8 rounded-2xl border border-rose-900 bg-rose-950/40 px-6 py-5 text-sm text-rose-200">
              {featuredError}
            </p>
          ) : featuredMusicians.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-[#303642] bg-[#111827] px-6 py-10 text-center">
              <Music2 size={30} className="mx-auto text-slate-500" />
              <p className="mt-4 font-semibold text-white">No featured musicians yet.</p>
              <p className="mt-2 text-sm text-slate-400">Musician profiles appear here after their owners complete their profile.</p>
            </div>
          ) : (
            <div
              ref={featuredCarouselRef}
              className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-3 sm:gap-5"
              aria-label="Featured musician profiles"
            >
              {featuredMusicians.map((musician) => {
                const imageUrl = getAssetUrl(musician.profile_image_url)
                return (
                  <article key={musician.id} className="basis-[85%] shrink-0 snap-start overflow-hidden rounded-2xl border border-[#303642] bg-[#1B1F29] transition hover:border-blue-500/60 sm:basis-[calc((100%-1.25rem)/2)] lg:basis-[calc((100%-2.5rem)/3)]">
                    <Link to={`/musicians/${musician.id}`} className="block">
                      <div className="relative grid aspect-[1.4] place-items-center overflow-hidden bg-[#111827]">
                        {imageUrl ? (
                          <img src={imageUrl} alt={`${musician.stage_name} performing`} loading="lazy" className="h-full w-full object-cover" />
                        ) : (
                          <Music2 size={48} className="text-blue-400/70" />
                        )}
                        <span className="absolute bottom-3 left-3 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white">
                          Musician
                        </span>
                      </div>
                      <div className="p-5">
                        <p className="text-xs font-semibold text-blue-300">{musician.city}</p>
                        <h3 className="mt-2 truncate text-lg font-bold text-white">{musician.stage_name}</h3>
                        <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-slate-400">
                          {musician.bio || 'Discover this performer on Musibanda.'}
                        </p>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {musician.genres.slice(0, 3).map((genre) => (
                            <span key={genre} className="rounded-full border border-[#303642] bg-[#111827] px-2.5 py-1 text-xs text-slate-300">
                              {genre}
                            </span>
                          ))}
                        </div>
                      </div>
                    </Link>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 bg-[#111827] px-5 py-20 text-white sm:px-8 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Simple by design</p>
            <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              From first search to first song
            </h2>
            <p className="mt-4 text-sm leading-6 text-white/60">
              A clearer way to find live entertainment for the moments that matter.
            </p>
          </div>
          <div className="mt-14 grid gap-8 md:grid-cols-3 md:gap-6">
            {steps.map(({ number, title, description, icon: Icon }, index) => (
              <article key={number} className="relative border-t border-white/15 pt-7">
                {index < steps.length - 1 && (
                  <span className="absolute right-0 top-[-1px] hidden h-px w-8 translate-x-1/2 bg-amber-300 md:block" />
                )}
                <div className="flex items-center justify-between">
                  <span className="font-serif text-4xl text-amber-300/80">{number}</span>
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-amber-300">
                    <Icon size={22} />
                  </span>
                </div>
                <h3 className="mt-6 text-xl font-bold">{title}</h3>
                <p className="mt-3 max-w-sm text-sm leading-6 text-white/60">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="scroll-mt-24 bg-stone-50 px-5 py-20 sm:px-8 lg:px-10 lg:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-2 lg:items-center lg:gap-20">
          <div className="relative">
            <div className="absolute -left-3 -top-3 h-full w-full rounded-[2rem] border border-amber-300 sm:-left-5 sm:-top-5" />
            <img
              src="https://images.unsplash.com/photo-1524368535928-5b5e00ddc76b?auto=format&fit=crop&w=1200&q=85"
              alt="A crowd enjoying live music together"
              loading="lazy"
              className="relative aspect-[1.15] w-full rounded-[2rem] object-cover"
            />
            <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-white/15 bg-slate-950/80 p-5 text-white backdrop-blur sm:bottom-7 sm:left-7 sm:right-7 sm:p-6">
              <p className="font-serif text-xl italic sm:text-2xl">
                “Every gathering deserves a soundtrack that feels like yours.”
              </p>
              <p className="mt-3 text-xs font-semibold uppercase tracking-[0.14em] text-amber-300">
                The Musibanda idea
              </p>
            </div>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700">Why Musibanda</p>
            <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-4xl">
              Great music makes a good moment unforgettable.
            </h2>
            <p className="mt-5 text-sm leading-7 text-slate-600">
              Finding the right live performer should feel exciting, not overwhelming. Musibanda
              helps people discover local musicians and make event planning feel more personal.
            </p>
            <ul className="mt-8 space-y-4">
              {benefits.map((benefit) => (
                <li key={benefit} className="flex items-start gap-3 text-sm text-slate-700">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-amber-200 text-amber-900">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  {benefit}
                </li>
              ))}
            </ul>
            <div className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-xs font-semibold text-slate-600 shadow-sm ring-1 ring-slate-200">
              <ShieldCheck size={17} className="text-amber-700" />
              Profile information comes from musician accounts
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white px-5 py-20 sm:px-8 lg:px-10 lg:py-24">
        <div className="mx-auto grid max-w-7xl overflow-hidden rounded-[2rem] bg-blue-600 lg:grid-cols-[1fr_auto]">
          <div className="px-7 py-10 sm:px-12 sm:py-14">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-100">Let the good times play</p>
            <h2 className="mt-3 max-w-2xl font-serif text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">
              Ready to find your musician?
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-blue-50/85">
              Browse real musician profiles or join Musibanda as a musician.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/musicians"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-slate-950 px-6 py-3 text-sm font-bold text-white transition hover:bg-slate-800"
              >
                Browse musicians <ArrowRight size={16} />
              </Link>
              <a
                href="/register"
                className="inline-flex items-center justify-center rounded-full border border-white/30 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10"
              >
                Register as a musician
              </a>
            </div>
          </div>
          <div aria-hidden="true" className="relative hidden min-w-[250px] items-center justify-center overflow-hidden lg:flex">
          <div className="absolute h-64 w-64 rounded-full border border-white/20" />
          <div className="absolute h-44 w-44 rounded-full border border-white/20" />
          <Music2 size={88} strokeWidth={0.8} className="relative -rotate-12 text-white/75" />
          </div>
        </div>
      </section>

    </main>
  )
}

export default Home