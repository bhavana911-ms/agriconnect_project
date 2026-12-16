// Bell with unread count. New notifications arrive LIVE (Supabase Realtime), no refresh needed.
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../context/useAuth'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import {
  fetchNotifications, markAllNotificationsRead, markNotificationRead,
} from '../../services/notificationService'
import { timeAgo } from '../../lib/format'

export default function NotificationBell() {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(null)

  const load = useCallback(async () => {
    try {
      setItems(await fetchNotifications())
    } catch {
      /* the bell just stays as it was */
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useRealtimeTable({
    channel: `notifications-${user.id}`,
    table: 'notifications',
    filter: `user_id=eq.${user.id}`,
    onEvent: (payload) => {
      if (payload.eventType === 'INSERT') setToast(payload.new)
      load()
    },
  })

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 7000)
    return () => clearTimeout(t)
  }, [toast])

  const unread = items.filter((n) => !n.is_read).length

  async function openItem(n) {
    if (!n.is_read) {
      await markNotificationRead(n.id).catch(() => {})
      load()
    }
  }

  async function readAll() {
    await markAllNotificationsRead(user.id).catch(() => {})
    load()
  }

  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-label={`Notifications, ${unread} unread`}
        className="relative rounded-lg bg-white/15 px-3 py-1.5 text-base hover:bg-white/25">
        🔔
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <button aria-label="Close notifications" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-80 max-w-[90vw] overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-800 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
              <span className="font-semibold">Notifications</span>
              {unread > 0 && (
                <button onClick={readAll} className="text-xs font-medium text-sky2-600 hover:underline">Mark all as read</button>
              )}
            </div>
            <ul className="max-h-96 overflow-y-auto">
              {items.length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-400">No notifications yet</li>}
              {items.map((n) => (
                <li key={n.id}>
                  <button onClick={() => openItem(n)}
                    className={`block w-full border-b border-slate-50 px-4 py-3 text-left hover:bg-slate-50 ${n.is_read ? '' : 'bg-sky2-50/60'}`}>
                    <span className="flex items-start gap-2">
                      {!n.is_read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-sky2-600" />}
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{n.title}</span>
                        {n.body && <span className="block text-sm text-slate-600">{n.body}</span>}
                        <span className="mt-0.5 block text-xs text-slate-400">{timeAgo(n.created_at)}</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {toast && (
        <div className="fixed right-4 top-16 z-50 w-80 max-w-[90vw] rounded-xl border border-green-200 bg-white p-4 text-slate-800 shadow-xl">
          <p className="text-sm font-semibold">🔔 {toast.title}</p>
          {toast.body && <p className="mt-1 text-sm text-slate-600">{toast.body}</p>}
          <button onClick={() => setToast(null)} className="mt-2 text-xs text-slate-400 hover:text-slate-700">Dismiss</button>
        </div>
      )}
    </div>
  )
}
