// Pickup hubs (Kirana stores): nearby search, road distance, and the owner's own settings.
import { supabase } from '../lib/supabaseClient'

export async function fetchNearbyHubs(lat, lng, radiusKm) {
  const { data, error } = await supabase.rpc('nearby_hubs', {
    p_lat: lat, p_lng: lng, p_radius_km: radiusKm,
  })
  if (error) throw new Error('Could not find nearby stores: ' + error.message)
  return data
}

// Road distance (km) from one point to up to 10 hubs, using the free public OSRM server.
// Returns { [hub_id]: km }. If the service is down it returns {} and the app shows the
// straight-line distance instead, labelled as such.
export async function fetchRoadDistancesKm(origin, hubs) {
  const list = hubs.slice(0, 10)
  if (list.length === 0) return {}
  const coords = [origin, ...list].map((p) => `${p.lng},${p.lat}`).join(';')
  const url = `https://router.project-osrm.org/table/v1/driving/${coords}?sources=0&annotations=distance`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 7000)
  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) return {}
    const json = await res.json()
    const row = json.code === 'Ok' ? json.distances?.[0] : null
    if (!row) return {}
    const result = {}
    list.forEach((h, i) => {
      const meters = row[i + 1]
      if (typeof meters === 'number') result[h.hub_id] = meters / 1000
    })
    return result
  } catch {
    return {}
  } finally {
    clearTimeout(timer)
  }
}

export async function updateMyHub(hubId, fields) {
  const { error } = await supabase.from('pickup_hubs').update(fields).eq('id', hubId)
  if (error) throw new Error('Could not save your store settings: ' + error.message)
}
