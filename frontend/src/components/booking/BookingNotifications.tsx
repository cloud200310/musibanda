import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { apiRequest } from '../../lib/api'

type BookingNotification = {
  id: string
  title: string
  message: string
}

export default function BookingNotifications({ refreshKey = 0 }: { refreshKey?: number }) {
  const [notifications, setNotifications] = useState<BookingNotification[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    apiRequest<{ notifications: BookingNotification[] }>('/notifications/mine')
      .then(({ notifications: results }) => {
        if (active) {
          setNotifications(results)
          setError('')
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : 'Could not load notifications.')
        }
      })
    return () => {
      active = false
    }
  }, [refreshKey])

  return (
    <section className="mt-8 rounded-2xl border border-[#303642] bg-[#1B1F29] p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold text-white">
        <Bell size={18} className="text-blue-300" /> Upcoming booking reminders
      </h2>
      <p className="mt-2 text-sm text-slate-400">Confirmed performances scheduled within the next 24 hours.</p>
      {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
      {notifications.length === 0 && !error ? (
        <p className="mt-4 text-sm text-slate-400">No confirmed performances are coming up in the next 24 hours.</p>
      ) : (
        <ul className="mt-4 divide-y divide-[#303642]">
          {notifications.map((notification) => (
            <li key={notification.id} className="py-4 first:pt-0 last:pb-0">
              <div>
                <p className="text-sm font-semibold text-slate-200">{notification.title}</p>
                <p className="mt-1 text-sm leading-5 text-slate-400">{notification.message}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
