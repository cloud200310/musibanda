import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../../lib/api'
import { isValidPassword, passwordRequirement } from '../../lib/password'

export default function AccountSettings() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')
    if (!isValidPassword(newPassword)) {
      setError('New password must be between 8 and 64 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.')
      return
    }

    setSaving(true)
    try {
      const result = await apiRequest<{ message: string }>('/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setSuccess(result.message)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not change your password.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="min-h-[70vh] bg-[#0B0D12] px-5 py-12 text-white sm:px-8 lg:px-10">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">Account</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">Account settings</h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">Update your password and manage your profile.</p>
        <section className="mt-8 rounded-2xl border border-[#303642] bg-[#1B1F29] p-5 sm:p-8">
          <h2 className="text-lg font-bold text-white">Change password</h2>
          <p className="mt-2 text-sm text-slate-400">{passwordRequirement}</p>
          <form onSubmit={changePassword} className="mt-6 space-y-5">
            {error && <p role="alert" className="rounded-xl border border-rose-900 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">{error}</p>}
            {success && <p role="status" className="rounded-xl border border-emerald-800 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">{success}</p>}
            <label className="block text-sm font-semibold text-slate-200">
              Current password
              <input
                type="password"
                autoComplete="current-password"
                required
                maxLength={128}
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-4 py-3 text-sm text-white outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
              />
            </label>
            <label className="block text-sm font-semibold text-slate-200">
              New password
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={64}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-4 py-3 text-sm text-white outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
              />
            </label>
            <label className="block text-sm font-semibold text-slate-200">
              Confirm new password
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={64}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-4 py-3 text-sm text-white outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
              />
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? 'Updating password…' : 'Update password'}
              </button>
              <Link to="/account/profile" className="rounded-xl border border-[#303642] px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-blue-400 hover:text-blue-200">
                My profile
              </Link>
            </div>
          </form>
        </section>
      </div>
    </main>
  )
}
