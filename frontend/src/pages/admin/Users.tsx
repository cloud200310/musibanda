import { useEffect, useState, type FormEvent } from 'react'
import { Eye, RefreshCw, Search, X } from 'lucide-react'
import type { AccountRole } from '../../auth/AuthContext'
import { apiRequest, getAssetUrl } from '../../lib/api'
import { EmptyState, LoadingState, Notice, PageTitle, StatusBadge } from '../../components/admin/AdminUI'
import { formatDate } from '../../components/admin/formatDate'

type UserRecord = {
  id: string
  first_name: string
  middle_name: string | null
  last_name: string
  email: string
  contact_number: string | null
  role: AccountRole
  account_status: 'active' | 'inactive'
  created_at: string
  stage_name: string | null
}

type UserDetails = UserRecord & {
  profile_image_url: string | null
  bio: string | null
  genres: string[] | null
  city_municipality: string | null
  province: string | null
  starting_price: string | null
  event_types: string[] | null
}

type UserUpdate = Partial<Pick<UserRecord, 'first_name' | 'middle_name' | 'last_name' | 'email' | 'contact_number' | 'role' | 'account_status'>>

function getName(user: Pick<UserRecord, 'first_name' | 'middle_name' | 'last_name'>) {
  return [user.first_name, user.middle_name, user.last_name].filter(Boolean).join(' ')
}

export default function Users({ roleFilter }: { roleFilter?: 'customer' | 'musician' }) {
  const [users, setUsers] = useState<UserRecord[]>([])
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [roleSelection, setRoleSelection] = useState<AccountRole | 'all'>(roleFilter ?? 'all')
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [total, setTotal] = useState(0)
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [detailsError, setDetailsError] = useState('')
  const [selectedUser, setSelectedUser] = useState<UserDetails | null>(null)

  const selectedRole = roleFilter ?? roleSelection
  const pageCount = Math.max(1, Math.ceil(total / pageSize))

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (search) params.set('search', search)
    if (selectedRole !== 'all') params.set('role', selectedRole)
    if (status !== 'all') params.set('status', status)

    apiRequest<{ users: UserRecord[]; total: number }>(`/admin/users?${params}`)
      .then((result) => {
        if (!active) return
        setUsers(result.users)
        setTotal(result.total)
        const lastPage = Math.max(1, Math.ceil(result.total / pageSize))
        if (page > lastPage) {
          setLoading(true)
          setPage(lastPage)
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load users.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [page, pageSize, refreshKey, search, selectedRole, status])

  async function updateUser(id: string, updates: UserUpdate) {
    setSavingId(id)
    setError('')
    setSuccess('')
    try {
      await apiRequest(`/admin/users/${id}`, {
        method: 'PATCH',
        body: {
          ...(updates.first_name === undefined ? {} : { firstName: updates.first_name }),
          ...(updates.middle_name === undefined ? {} : { middleName: updates.middle_name }),
          ...(updates.last_name === undefined ? {} : { lastName: updates.last_name }),
          ...(updates.email === undefined ? {} : { email: updates.email }),
          ...(updates.contact_number === undefined ? {} : { contactNumber: updates.contact_number }),
          ...(updates.role === undefined ? {} : { role: updates.role }),
          ...(updates.account_status === undefined ? {} : { accountStatus: updates.account_status }),
        },
      })
      setSuccess('Account updated successfully.')
      setLoading(true)
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update this account.')
    } finally {
      setSavingId('')
    }
  }

  async function openDetails(id: string) {
    setDetailsOpen(true)
    setDetailsLoading(true)
    setDetailsError('')
    setSelectedUser(null)
    try {
      const result = await apiRequest<{ user: UserDetails }>(`/admin/users/${id}`)
      setSelectedUser(result.user)
    } catch (requestError) {
      setDetailsError(requestError instanceof Error ? requestError.message : 'Could not load this account.')
    } finally {
      setDetailsLoading(false)
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextSearch = searchText.trim()
    if (nextSearch !== search) {
      setError('')
      setLoading(true)
      setPage(1)
      setSearch(nextSearch)
    }
  }

  const title = roleFilter === 'customer' ? 'Manage Customers' : roleFilter === 'musician' ? 'Manage Musicians' : 'Manage Users'
  return (
    <>
      <PageTitle
        title={title}
        description={roleFilter ? `Review and manage ${roleFilter} accounts.` : 'Review and manage all registered accounts.'}
        action={(
          <button
            type="button"
              onClick={() => {
                setError('')
                setLoading(true)
                setRefreshKey((current) => current + 1)
              }}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        )}
      />
      <div className="mb-5 grid gap-3 lg:grid-cols-[minmax(260px,1fr)_190px_170px_auto]">
        <form onSubmit={submitSearch} className="flex gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search users by name, email, contact number, or musician name</span>
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Search name, email, contact number, or band"
              maxLength={120}
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
            />
          </label>
          <button type="submit" className="rounded-xl bg-[#101820] px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800">
            Search
          </button>
        </form>
        {!roleFilter && (
          <label className="text-sm font-medium text-slate-600">
            <span className="sr-only">Filter by account role</span>
            <select
              aria-label="Filter by account role"
              value={roleSelection}
              onChange={(event) => {
                setError('')
                setLoading(true)
                setRoleSelection(event.target.value as AccountRole | 'all')
                setPage(1)
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none focus:border-amber-500"
            >
              <option value="all">All account roles</option>
              <option value="customer">Customers</option>
              <option value="musician">Musicians</option>
              <option value="admin">Administrators</option>
            </select>
          </label>
        )}
        <label className="text-sm font-medium text-slate-600">
          <span className="sr-only">Filter by account status</span>
          <select
            aria-label="Filter by account status"
            value={status}
            onChange={(event) => {
              setError('')
              setLoading(true)
              setStatus(event.target.value as 'all' | 'active' | 'inactive')
              setPage(1)
            }}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none focus:border-amber-500"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <label className="text-sm font-medium text-slate-600">
          <span className="sr-only">Rows per page</span>
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(event) => {
              setError('')
              setLoading(true)
              setPageSize(Number(event.target.value))
              setPage(1)
            }}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none focus:border-amber-500"
          >
            <option value={10}>10 per page</option>
            <option value={25}>25 per page</option>
            <option value={50}>50 per page</option>
          </select>
        </label>
      </div>
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      {success && <div className="mb-4"><Notice variant="success">{success}</Notice></div>}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? <LoadingState /> : error ? (
          <p className="px-5 py-12 text-center text-sm text-slate-500">Accounts could not be loaded.</p>
        ) : users.length ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1120px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-4 font-semibold">User ID</th>
                    <th className="px-5 py-4 font-semibold">Name / email</th>
                    <th className="px-5 py-4 font-semibold">Contact number</th>
                    <th className="px-5 py-4 font-semibold">Role</th>
                    <th className="px-5 py-4 font-semibold">Registered</th>
                    <th className="px-5 py-4 font-semibold">Status</th>
                    <th className="px-5 py-4 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((user) => (
                    <UserRow
                      key={`${user.id}:${user.first_name}:${user.middle_name}:${user.last_name}:${user.email}`}
                      user={user}
                      saving={savingId === user.id}
                      onSave={updateUser}
                      onView={() => void openDetails(user.id)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
              <p>
                {total === 0 ? 'No accounts' : `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total} accounts`}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => {
                    setLoading(true)
                    setPage((current) => Math.max(1, current - 1))
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                <span aria-live="polite" className="px-2">Page {page} of {pageCount}</span>
                <button
                  type="button"
                  disabled={page >= pageCount || loading}
                  onClick={() => {
                    setLoading(true)
                    setPage((current) => Math.min(pageCount, current + 1))
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        ) : <EmptyState>No registered users match these filters.</EmptyState>}
      </section>
      {detailsOpen && (
        <UserDetailsDialog
          user={selectedUser}
          loading={detailsLoading}
          error={detailsError}
          onClose={() => setDetailsOpen(false)}
        />
      )}
    </>
  )
}

function UserRow({ user, saving, onSave, onView }: {
  user: UserRecord
  saving: boolean
  onSave: (id: string, updates: UserUpdate) => Promise<void>
  onView: () => void
}) {
  const [firstName, setFirstName] = useState(user.first_name)
  const [middleName, setMiddleName] = useState(user.middle_name ?? '')
  const [lastName, setLastName] = useState(user.last_name)
  const [email, setEmail] = useState(user.email)
  const [contactNumber, setContactNumber] = useState(user.contact_number ?? '')
  const displayName = getName(user)

  return (
    <tr>
      <td className="px-5 py-4 font-mono text-xs text-slate-500" title={user.id}>{user.id}</td>
      <td className="px-5 py-4">
        <p className="font-semibold text-slate-800">{displayName}</p>
        {user.stage_name && user.stage_name !== displayName && <p className="mt-0.5 text-xs text-slate-500">Band: {user.stage_name}</p>}
        <p className="mt-0.5 text-xs text-slate-500">{user.email}</p>
      </td>
      <td className="px-5 py-4 text-slate-600">{user.contact_number || '—'}</td>
      <td className="px-5 py-4">
        <select
          aria-label={`Role for ${displayName}`}
          value={user.role}
          disabled={saving}
          onChange={(event) => void onSave(user.id, { role: event.target.value as AccountRole })}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm capitalize text-slate-700"
        >
          <option value="customer">Customer</option>
          <option value="musician">Musician</option>
          <option value="admin">Administrator</option>
        </select>
      </td>
      <td className="px-5 py-4 text-slate-600">{formatDate(user.created_at)}</td>
      <td className="px-5 py-4"><StatusBadge value={user.account_status} /></td>
      <td className="px-5 py-4">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onView} className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:text-blue-900">
            <Eye size={15} /> View
          </button>
          <details className="relative">
            <summary className="cursor-pointer font-semibold text-amber-800 hover:text-amber-950">Edit</summary>
            <form
              className="absolute right-0 z-10 mt-2 w-72 space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-xl"
              onSubmit={(event) => {
                event.preventDefault()
                void onSave(user.id, {
                  first_name: firstName,
                  middle_name: middleName,
                  last_name: lastName,
                  email,
                  contact_number: contactNumber || null,
                })
              }}
            >
              <input aria-label="First name" required maxLength={100} value={firstName} onChange={(event) => setFirstName(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              <input aria-label="Middle name" maxLength={100} value={middleName} onChange={(event) => setMiddleName(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              <input aria-label="Last name" required maxLength={100} value={lastName} onChange={(event) => setLastName(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              <input aria-label="Email" required type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              <input aria-label="Contact number" minLength={7} maxLength={38} value={contactNumber} onChange={(event) => setContactNumber(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              <button disabled={saving} className="w-full rounded-lg bg-amber-400 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-60">
                {saving ? 'Saving…' : 'Save details'}
              </button>
            </form>
          </details>
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSave(user.id, { account_status: user.account_status === 'active' ? 'inactive' : 'active' })}
            className="font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-50"
          >
            {user.account_status === 'active' ? 'Deactivate' : 'Activate'}
          </button>
        </div>
      </td>
    </tr>
  )
}

function UserDetailsDialog({ user, loading, error, onClose }: {
  user: UserDetails | null
  loading: boolean
  error: string
  onClose: () => void
}) {
  const imageUrl = getAssetUrl(user?.profile_image_url)
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/60 p-4 sm:items-center" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="user-details-title" className="my-8 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="user-details-title" className="text-xl font-bold text-slate-900">User details</h2>
            <p className="mt-1 text-sm text-slate-500">Account information stored in Musibanda.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close user details" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
            <X size={18} />
          </button>
        </div>
        {loading ? <LoadingState /> : error ? (
          <div className="mt-5"><Notice>{error}</Notice></div>
        ) : user ? (
          <div className="mt-6 space-y-5">
            <div className="flex items-center gap-4">
              {imageUrl && <img src={imageUrl} alt="" className="h-16 w-16 rounded-full object-cover" />}
              <div>
                <h3 className="text-lg font-semibold text-slate-900">{user.stage_name || getName(user)}</h3>
                {user.stage_name && user.stage_name !== getName(user) && <p className="text-sm text-slate-500">{getName(user)}</p>}
                <p className="text-sm text-slate-600">{user.email}</p>
              </div>
            </div>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <Detail label="User ID" value={user.id} />
              <Detail label="Contact number" value={user.contact_number} />
              <Detail label="Account role" value={roleLabel(user.role)} />
              <Detail label="Account status" value={user.account_status} />
              <Detail label="Registration date" value={formatDate(user.created_at)} />
              {user.role === 'musician' && (
                <>
                  <Detail label="City or municipality" value={user.city_municipality} />
                  <Detail label="Province" value={user.province} />
                  <Detail label="Genres" value={user.genres?.join(', ')} />
                  <Detail label="Starting price" value={formatPrice(user.starting_price)} />
                  <Detail label="Events" value={user.event_types?.join(', ')} />
                  <div className="sm:col-span-2"><Detail label="Biography" value={user.bio} /></div>
                </>
              )}
            </dl>
          </div>
        ) : null}
      </section>
    </div>
  )
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm text-slate-800">{value}</dd>
    </div>
  )
}

function roleLabel(role: AccountRole) {
  return role === 'admin' ? 'Administrator' : role === 'musician' ? 'Musician' : 'Customer'
}

function formatPrice(value: string | null) {
  if (!value) return null
  const amount = Number(value)
  return Number.isFinite(amount) ? new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(amount) : value
}
