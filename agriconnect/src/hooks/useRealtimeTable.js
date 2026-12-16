// Subscribe to live database changes (Supabase Realtime). Row Level Security still applies:
// you only receive changes for rows you are allowed to read.
import { useEffect, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'

export function useRealtimeTable({ channel, table, filter, enabled = true, onEvent }) {
  const handlerRef = useRef(onEvent)
  useEffect(() => {
    handlerRef.current = onEvent
  })

  useEffect(() => {
    if (!enabled) return
    const config = { event: '*', schema: 'public', table }
    if (filter) config.filter = filter
    const ch = supabase
      .channel(channel)
      .on('postgres_changes', config, (payload) => handlerRef.current?.(payload))
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [channel, table, filter, enabled])
}
