import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import AuthLayout from '../../components/auth/AuthLayout'
import { isValidPassword, passwordRequirement } from '../../lib/password'

export default function Register() {
  const { register } = useAuth()
  const [firstName, setFirstName] = useState('')
  const [middleName, setMiddleName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [contactNumber, setContactNumber] = useState('')
  const [role, setRole] = useState<'customer' | 'musician'>('customer')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')
    if (!firstName.trim() || !lastName.trim()) {
      setError('Enter your first and last name.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.')
      return
    }
    if (contactNumber.trim() && (contactNumber.trim().length < 7 || contactNumber.trim().length > 38)) {
      setError('Enter a valid contact number or leave it blank.')
      return
    }
    if (!isValidPassword(password)) {
      setError('Password must be between 8 and 64 characters.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      await register({
        firstName: firstName.trim(),
        middleName: middleName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
        contactNumber: contactNumber.trim() || null,
        role,
      })
      setSuccess('Your account has been created successfully. You are now signed in.')
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to create your account. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout eyebrow="Join the community" title="Create your account" description="Find your place in the Musibanda community.">
      {success ? (
        <div className="space-y-5">
          <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800">{success}</p>
          <Link to="/" className="flex w-full justify-center rounded-xl bg-amber-400 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300">Continue to Musibanda</Link>
        </div>
      ) : (
        <form className="grid grid-cols-2 gap-x-3 gap-y-1.5 max-[375px]:gap-y-0.5 sm:gap-x-4 sm:gap-y-2" onSubmit={handleSubmit} noValidate>
          <label className="block text-sm max-[375px]:text-xs font-semibold text-slate-700">
            First name
            <input value={firstName} onChange={(event) => setFirstName(event.target.value)} autoComplete="given-name" required maxLength={100} placeholder="First name" className="mt-1 max-[375px]:mt-0.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 max-[375px]:py-1.5 text-sm max-[375px]:text-xs outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" />
          </label>
          <label className="block text-sm max-[375px]:text-xs font-semibold text-slate-700">
            Middle name <span className="font-normal text-slate-500">(optional)</span>
            <input value={middleName} onChange={(event) => setMiddleName(event.target.value)} autoComplete="additional-name" maxLength={100} placeholder="Middle name" className="mt-1 max-[375px]:mt-0.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 max-[375px]:py-1.5 text-sm max-[375px]:text-xs outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" />
          </label>
          <label className="block text-sm max-[375px]:text-xs font-semibold text-slate-700">
            Last name
            <input value={lastName} onChange={(event) => setLastName(event.target.value)} autoComplete="family-name" required maxLength={100} placeholder="Last name" className="mt-1 max-[375px]:mt-0.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 max-[375px]:py-1.5 text-sm max-[375px]:text-xs outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" />
          </label>
          <label className="block text-sm max-[375px]:text-xs font-semibold text-slate-700">
            Email address
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required maxLength={255} placeholder="you@example.com" className="mt-1 max-[375px]:mt-0.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 max-[375px]:py-1.5 text-sm max-[375px]:text-xs outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" />
          </label>
          <label className="block text-sm max-[375px]:text-xs font-semibold text-slate-700">
            Contact number <span className="font-normal text-slate-500">(optional)</span>
            <input type="tel" value={contactNumber} onChange={(event) => setContactNumber(event.target.value)} autoComplete="tel" maxLength={38} placeholder="+63 917 123 4567" className="mt-1 max-[375px]:mt-0.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 max-[375px]:py-1.5 text-sm max-[375px]:text-xs outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" />
          </label>
          <fieldset className="col-span-full min-w-0">
            <legend className="mb-1 max-[375px]:mb-0 text-sm max-[375px]:text-xs font-semibold text-slate-700">Account type</legend>
            <div className="grid grid-cols-2 gap-3">
              {(['customer', 'musician'] as const).map((accountRole) => (
                <label key={accountRole} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 max-[375px]:py-1.5 text-sm max-[375px]:text-xs font-medium capitalize transition ${role === accountRole ? 'border-amber-500 bg-amber-50 text-amber-950' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                  <input type="radio" name="role" value={accountRole} checked={role === accountRole} onChange={() => setRole(accountRole)} className="accent-amber-500" />
                  {accountRole}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="block text-sm max-[375px]:text-xs font-semibold text-slate-700">
            <label htmlFor="register-password">Password</label>
            <span className="relative mt-1 max-[375px]:mt-0.5 block">
              <input id="register-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required minLength={8} maxLength={64} className="w-full rounded-xl border border-slate-200 px-4 py-2.5 max-[375px]:py-1.5 pr-12 text-sm max-[375px]:text-xs outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" />
              <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-400" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </span>
            <span className="mt-1 block text-[11px] font-normal text-slate-500">{passwordRequirement}</span>
          </div>
          <div className="block text-sm max-[375px]:text-xs font-semibold text-slate-700">
            <label htmlFor="register-confirm-password">Confirm password</label>
            <span className="relative mt-1 max-[375px]:mt-0.5 block">
              <input id="register-confirm-password" type={showConfirmation ? 'text' : 'password'} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" required minLength={8} maxLength={64} className="w-full rounded-xl border border-slate-200 px-4 py-2.5 max-[375px]:py-1.5 pr-12 text-sm max-[375px]:text-xs outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" />
              <button type="button" onClick={() => setShowConfirmation((visible) => !visible)} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-400" aria-label={showConfirmation ? 'Hide confirmation password' : 'Show confirmation password'}>{showConfirmation ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </span>
          </div>
          {error && <p role="alert" className="col-span-full rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</p>}
          <button type="submit" disabled={loading} className="col-span-full flex w-full justify-center rounded-xl bg-amber-400 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60">
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>
      )}
      {!success && <p className="mt-3 text-center text-sm text-slate-500">Already have an account? <Link to="/login" className="font-bold text-amber-800 hover:text-amber-950">Sign in</Link></p>}
    </AuthLayout>
  )
}