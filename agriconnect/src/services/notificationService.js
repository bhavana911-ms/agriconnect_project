import { supabase } from '../lib/supabaseClient'

// RLS returns only the logged-in user's own notifications.
export async function fetchNotifications(limit = 30) {
  const { data, error } = await supabase
    .from('notifications').select('*').order('created_at', { ascending: false }).limit(limit)
  if (error) throw new Error(error.message)
  return data
}

export async function markNotificationRead(id) {
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id)
  if (error) throw new Error(error.message)
}

export async function markAllNotificationsRead(userId) {
  const { error } = await supabase
    .from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false)
  if (error) throw new Error(error.message)
}
