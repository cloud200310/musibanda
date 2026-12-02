import { useAuth } from '../../auth/useAuth'
import ProfileImageUpload from '../../components/ProfileImageUpload'

export default function AccountProfile() {
  const { user, updateProfileImage } = useAuth()

  if (!user) return null

  return (
    <main className="min-h-[70vh] bg-[#0B0D12] px-5 py-12 text-white sm:px-8 lg:px-10">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">Account</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">My profile</h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">Manage the picture shown with your Musibanda account.</p>
        <section className="mt-8 space-y-8 rounded-2xl border border-[#303642] bg-[#1B1F29] p-5 sm:p-8">
          <ProfileImageUpload
            imageUrl={user.profileImageUrl}
            name={user.fullName}
            onUploaded={updateProfileImage}
          />
          <dl className="grid gap-5 border-t border-[#303642] pt-6 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Name</dt>
              <dd className="mt-1 text-sm font-medium text-white">{user.fullName}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Email</dt>
              <dd className="mt-1 break-all text-sm font-medium text-white">{user.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Phone</dt>
              <dd className="mt-1 text-sm font-medium text-white">{user.phone}</dd>
            </div>
          </dl>
        </section>
      </div>
    </main>
  )
}
