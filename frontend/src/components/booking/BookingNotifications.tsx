import { useEffect, useState } from 'react'
import { Bell, Check } from 'lucide-react'
import { apiRequest } from '../../lib/api'

type BookingNotification = {
  id: string
  title: string
  message: string
  is_read: boolean
  created_at: string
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

  async function markAsRead(notification: BookingNotification) {
    try {
      await apiRequest(`/notifications/${notification.id}`, {
        method: 'PATCH',
        body: { isRead: true },
      })
      setNotifications((current) => current.map((item) =>
        item.id === notification.id ? { ...item, is_read: true } : item,
      ))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update this notification.')
    }
  }

  return (
    <section className="mt-8 rounded-2xl border border-[#303642] bg-[#1B1F29] p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold text-white">
        <Bell size={18} className="text-blue-300" /> Booking notifications
      </h2>
      {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
      {notifications.length === 0 && !error ? (
        <p className="mt-4 text-sm text-slate-400">No booking notifications yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-[#303642]">
          {notifications.map((notification) => (
            <li key={notification.id} className={`flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0 ${notification.is_read ? 'opacity-70' : ''}`}>
              <div>
                <p className="text-sm font-semibold text-slate-200">{notification.title}</p>
                <p className="mt-1 text-sm leading-5 text-slate-400">{notification.message}</p>
                <time dateTime={notification.created_at} className="mt-2 block text-xs text-slate-500">
                  {new Date(notification.created_at).toLocaleString()}
                </time>
              </div>
              {!notification.is_read && (
                <button
                  type="button"
                  aria-label={`Mark ${notification.title} as read`}
                  onClick={() => void markAsRead(notification)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#303642] px-2.5 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-blue-400 hover:text-blue-200"
                >
                  <Check size={13} /> Read
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
