import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Play } from 'lucide-react'
import { useAuth } from '../../auth/useAuth'
import ProfileImageUpload from '../../components/ProfileImageUpload'
import { apiRequest, uploadProfileImage } from '../../lib/api'
import { eventCategories } from '../../lib/events'
import { musicGenres, type MusicianProfile } from '../../lib/musicians'

type ProfileForm = {
  stageName: string
  bio: string
  genres: string[]
  cityMunicipality: string
  province: string
  startingPrice: string
  youtubeVideoUrl: string
  eventTypes: string[]
  profileImageUrl: string
}

const emptyProfile: ProfileForm = {
  stageName: '',
  bio: '',
  genres: [],
  cityMunicipality: '',
  province: '',
  startingPrice: '',
  youtubeVideoUrl: '',
  eventTypes: [],
  profileImageUrl: '',
}

function toProfileForm(profile: MusicianProfile): ProfileForm {
  return {
    stageName: profile.stage_name,
    bio: profile.bio,
    genres: profile.genres,
    cityMunicipality: profile.city_municipality ?? '',
    province: profile.province ?? '',
    startingPrice: profile.starting_price ?? '',
    youtubeVideoUrl: profile.youtube_video_url ?? '',
    eventTypes: profile.event_types,
    profileImageUrl: profile.profile_image_url ?? '',
  }
}

export default function MusicianProfileEditor() {
  const { user, updateProfileImage } = useAuth()
  const [form, setForm] = useState<ProfileForm>(emptyProfile)
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const feedbackRef = useRef<HTMLDivElement>(null)
  const shouldScrollToFeedback = useRef(false)
  const profileSuggestions = [
    form.genres.length === 0 ? 'Add at least one music genre' : '',
    !form.cityMunicipality.trim() ? 'Add your city or municipality' : '',
  ].filter((field) => field !== '')

  useEffect(() => {
    if (!shouldScrollToFeedback.current || (!error && !success)) return
    shouldScrollToFeedback.current = false
    feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [error, success])

  useEffect(() => {
    let active = true
    apiRequest<{ musician: MusicianProfile }>('/musicians/me/profile')
      .then(({ musician }) => {
        if (active) setForm(toProfileForm(musician))
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load your profile.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  function toggleValue(key: 'genres' | 'eventTypes', value: string) {
    setForm((current) => ({
      ...current,
      [key]: current[key].includes(value)
        ? current[key].filter((item) => item !== value)
        : [...current[key], value],
    }))
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    shouldScrollToFeedback.current = true
    setError('')
    setSuccess('')
    setSaving(true)
    try {
      const result = await apiRequest<{ musician: MusicianProfile }>('/musicians/me/profile', {
        method: 'PATCH',
        body: {
          stageName: form.stageName.trim(),
          bio: form.bio.trim(),
          genres: form.genres,
          cityMunicipality: form.cityMunicipality.trim() || null,
          province: form.province.trim() || null,
          startingPrice: form.startingPrice === '' ? null : Number(form.startingPrice),
          eventTypes: form.eventTypes,
          youtubeVideoUrl: form.youtubeVideoUrl.trim() || null,
        },
      })
      let savedProfile = result.musician
      setForm(toProfileForm(savedProfile))

      if (selectedImageFile) {
        try {
          const uploadedImage = await uploadProfileImage(selectedImageFile)
          savedProfile = { ...savedProfile, profile_image_url: uploadedImage.profileImageUrl }
          setSelectedImageFile(null)
          updateProfileImage(uploadedImage.profileImageUrl)
        } catch (uploadError) {
          setError(`Profile details were saved, but the picture could not be uploaded: ${uploadError instanceof Error ? uploadError.message : 'Please try again.'}`)
          return
        }
      }

      setForm(toProfileForm(savedProfile))
      setSuccess('Profile updated successfully!')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save your profile.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <main className="min-h-[70vh] bg-[#0B0D12] px-5 py-16 text-center text-slate-400">Loading your profile…</main>

  return (
    <main className="min-h-[70vh] bg-[#0B0D12] px-5 py-12 text-white sm:px-8 lg:px-10">
      <div className="mx-auto max-w-4xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">Musician account</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">Your musician profile</h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">Set the details customers will see when they browse musicians. Your account information is not shown in public listings.</p>
        <div className={`mt-6 rounded-xl border px-4 py-3 text-sm ${profileSuggestions.length > 0 ? 'border-amber-800 bg-amber-950/30 text-amber-100' : 'border-emerald-800 bg-emerald-950/30 text-emerald-100'}`}>
          {profileSuggestions.length > 0 ? (
            <>
              <p className="font-semibold">Your profile can appear in Browse Musicians now. Add these details to help customers discover you:</p>
              <ul className="mt-2 list-inside list-disc space-y-1">
                {profileSuggestions.map((field) => <li key={field}>{field}</li>)}
              </ul>
            </>
          ) : (
            <p className="font-semibold">Your profile can appear in Browse Musicians. A short biography helps customers learn about you. Save your profile to update your listing.</p>
          )}
        </div>
        <form onSubmit={saveProfile} className="mt-8 space-y-6 rounded-2xl border border-[#303642] bg-[#1B1F29] p-5 sm:p-8">
          {(error || success) && (
            <div ref={feedbackRef}>
              {error && <p role="alert" className="rounded-xl border border-rose-900 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">{error}</p>}
              {success && <p role="status" className="rounded-xl border border-emerald-800 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">{success}</p>}
            </div>
          )}
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm font-semibold text-slate-200">Stage or band name
              <input required minLength={2} maxLength={150} value={form.stageName} onChange={(event) => setForm({ ...form, stageName: event.target.value })} placeholder={user ? `${user.firstName} ${user.lastName}` : 'Your performer name'} className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-4 py-3 text-sm text-white outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15" />
            </label>
            <label className="text-sm font-semibold text-slate-200">Starting price (PHP)
              <input type="number" min="0" max="99999999.99" step="0.01" value={form.startingPrice} onChange={(event) => setForm({ ...form, startingPrice: event.target.value })} placeholder="Leave blank if not set" className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-4 py-3 text-sm text-white outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15" />
            </label>
          </div>
          <ProfileImageUpload
            key={form.profileImageUrl}
            imageUrl={form.profileImageUrl || null}
            name={form.stageName || (user ? `${user.firstName} ${user.lastName}` : 'Musician')}
            deferUpload
            disabled={saving}
            onFileSelected={setSelectedImageFile}
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm font-semibold text-slate-200">City or municipality
              <input maxLength={100} value={form.cityMunicipality} onChange={(event) => setForm({ ...form, cityMunicipality: event.target.value })} placeholder="City or municipality" className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-4 py-3 text-sm text-white outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15" />
            </label>
            <label className="text-sm font-semibold text-slate-200">Province <span className="font-normal text-slate-400">(optional)</span>
              <input maxLength={100} value={form.province} onChange={(event) => setForm({ ...form, province: event.target.value })} placeholder="Province" className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-4 py-3 text-sm text-white outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15" />
            </label>
          </div>
          <label className="block text-sm font-semibold text-slate-200">Short biography
            <textarea maxLength={2000} rows={4} value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} placeholder="Tell customers about your sound and experience." className="mt-2 w-full resize-y rounded-xl border border-[#303642] bg-[#111827] px-4 py-3 text-sm leading-6 text-white outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15" />
          </label>
          <section className="rounded-2xl border border-[#303642] bg-[#111827]/70 p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red-500/10 text-red-300">
                <Play size={20} fill="currentColor" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-white">Let customers hear you perform</h2>
                <p className="mt-1 text-sm leading-6 text-slate-400">Add a YouTube video of a song or live performance. It will appear on your public profile below the booking button.</p>
              </div>
            </div>
            <label className="mt-5 block text-sm font-semibold text-slate-200">YouTube video link <span className="font-normal text-slate-500">(optional)</span>
              <input
                type="url"
                maxLength={2048}
                value={form.youtubeVideoUrl}
                onChange={(event) => setForm({ ...form, youtubeVideoUrl: event.target.value })}
                placeholder="https://youtu.be/your-video-id"
                className="mt-2 w-full rounded-xl border border-[#303642] bg-[#0B0D12] px-4 py-3 text-sm text-white outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
              />
            </label>
            <p className="mt-2 text-xs leading-5 text-slate-500">Use a YouTube video, Shorts, or live link. Make sure the video is public or unlisted so customers can watch it.</p>
          </section>
          <fieldset>
            <legend className="text-sm font-semibold text-slate-200">Music genres</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {musicGenres.map((genre) => <label key={genre} className={`cursor-pointer rounded-full border px-3 py-2 text-xs font-semibold transition ${form.genres.includes(genre) ? 'border-blue-500 bg-blue-600/20 text-blue-200' : 'border-[#303642] text-slate-300 hover:bg-white/5'}`}><input className="sr-only" type="checkbox" checked={form.genres.includes(genre)} onChange={() => toggleValue('genres', genre)} />{genre}</label>)}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold text-slate-200">Events you perform at</legend>
            <div className="mt-3 grid max-h-60 grid-cols-2 gap-2 overflow-y-auto rounded-xl border border-[#303642] bg-[#111827] p-3 sm:grid-cols-3">
              {eventCategories.map((eventType) => <label key={eventType} className="flex items-center gap-2 rounded-lg px-2 py-2 text-xs text-slate-300 hover:bg-white/5"><input type="checkbox" checked={form.eventTypes.includes(eventType)} onChange={() => toggleValue('eventTypes', eventType)} className="h-4 w-4 rounded border-[#303642] accent-blue-500" />{eventType}</label>)}
            </div>
          </fieldset>
          <button type="submit" disabled={saving} className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60">{saving ? 'Saving…' : 'Save profile'}</button>
        </form>
      </div>
    </main>
  )
}