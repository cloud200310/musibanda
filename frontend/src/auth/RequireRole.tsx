import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import type { AccountRole } from './AuthContext'
import { getRoleHomePath } from './roleRoutes'
import { useAuth } from './useAuth'

export default function RequireRole({ role }: { role: AccountRole }) {
  const { user, loading, sessionError } = useAuth()
  const location = useLocation()
  const requestedPath = `${location.pathname}${location.search}${location.hash}`

  if (loading) {
    return <main className="grid min-h-screen place-items-center bg-slate-950 text-slate-200">Checking your session…</main>
  }
  if (sessionError) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0B0D12] px-6">
      <div className="max-w-md rounded-2xl border border-rose-900 bg-[#1B1F29] p-7 text-center shadow-sm">
        <p role="alert" className="text-sm leading-6 text-rose-300">{sessionError}</p>
        <Link to="/login" className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white">Go to sign in</Link>
        </div>
      </main>
    )
  }
  if (!user) return <Navigate to="/login" replace state={{ from: requestedPath }} />
  if (user.role !== role) {
    return <Navigate to={getRoleHomePath(user.role)} replace />
  }
  return <Outlet />
}
