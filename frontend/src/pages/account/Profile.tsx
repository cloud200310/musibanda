import { useState, type FormEvent } from 'react'
import { useAuth } from '../../auth/useAuth'

export default function AccountProfile() {
  const { user, updateProfile } = useAuth()
  const [firstName, setFirstName] = useState(user?.firstName ?? '')
  const [middleName, setMiddleName] = useState(user?.middleName ?? '')
  const [lastName, setLastName] = useState(user?.lastName ?? '')
  const [contactNumber, setContactNumber] = useState(user?.contactNumber ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  if (!user) return null

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      await updateProfile({
        firstName: firstName.trim(),
        middleName: middleName.trim(),
        lastName: lastName.trim(),
        contactNumber: contactNumber.trim() || null,
      })
      setSuccess('Profile updated successfully.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update your profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="min-h-[70vh] bg-[#0B0D12] px-5 py-12 text-white sm:px-8 lg:px-10">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">Account</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">My profile</h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">Manage your name and contact details.</p>
        <section className="mt-8 space-y-8 rounded-2xl border border-[#303642] bg-[#1B1F29] p-5 sm:p-8">
          <form onSubmit={saveProfile} className="space-y-5">
            {error && <p role="alert" className="rounded-xl border border-rose-900 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">{error}</p>}
            {success && <p role="status" className="rounded-xl border border-emerald-800 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">{success}</p>}
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="text-sm font-semibold text-slate-200">First name
                <input required maxLength={100} autoComplete="given-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-4 py-3 text-sm text-white outline-none focus:border-blue-500" />
              </label>
              <label className="text-sm font-semibold text-slate-200">Middle name <span className="font-normal text-slate-400">(optional)</span>
                <input maxLength={100} autoComplete="additional-name" value={middleName} onChange={(event) => setMiddleName(event.target.value)} className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-4 py-3 text-sm text-white outline-none focus:border-blue-500" />
              </label>
              <label className="text-sm font-semibold text-slate-200">Last name
                <input required maxLength={100} autoComplete="family-name" value={lastName} onChange={(event) => setLastName(event.target.value)} className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-4 py-3 text-sm text-white outline-none focus:border-blue-500" />
              </label>
            </div>
            <label className="block text-sm font-semibold text-slate-200">Contact number <span className="font-normal text-slate-400">(optional)</span>
              <input type="tel" maxLength={38} autoComplete="tel" value={contactNumber} onChange={(event) => setContactNumber(event.target.value)} className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-4 py-3 text-sm text-white outline-none focus:border-blue-500" />
            </label>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Email</p>
              <p className="mt-1 break-all text-sm font-medium text-white">{user.email}</p>
            </div>
            <button type="submit" disabled={saving} className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-500 disabled:opacity-60">
              {saving ? 'Saving…' : 'Save profile'}
            </button>
          </form>
        </section>
      </div>
    </main>
  )
}
