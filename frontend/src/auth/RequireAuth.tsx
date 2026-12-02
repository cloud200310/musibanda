import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './useAuth'

export default function RequireAuth() {
  const { user, loading, sessionError } = useAuth()
  const location = useLocation()
  const from = `${location.pathname}${location.search}${location.hash}`

  if (loading) {
    return <main className="grid min-h-screen place-items-center bg-[#0B0D12] text-slate-200">Checking your session…</main>
  }
  if (sessionError) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0B0D12] px-6">
        <div className="max-w-md rounded-2xl border border-rose-800 bg-[#1B1F29] p-7 text-center shadow-sm">
          <p role="alert" className="text-sm leading-6 text-rose-300">{sessionError}</p>
          <Link to="/login" state={{ from, notice: 'Please log in to browse musicians.' }} className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-500">Go to sign in</Link>
        </div>
      </main>
    )
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from, notice: 'Please log in to browse musicians.' }} />
  }
  return <Outlet />
}
