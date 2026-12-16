// Location helpers: device GPS (with permission) + OpenStreetMap Nominatim address search (free).
// Nominatim asks for light use, so we only call it when the user clicks a button.

export const EMPTY_LOCATION = { address: '', lat: null, lng: null, source: '' }

const NOMINATIM = 'https://nominatim.openstreetmap.org'

// Asks the browser for permission and returns the REAL device position.
export function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject({ code: 0, message: 'unsupported' })
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    )
  })
}

export function geolocationErrorMessage(err) {
  if (err?.code === 1)
    return 'Location permission was denied, so no GPS location was taken. Type your area or address above and press Search instead.'
  if (err?.code === 2) return 'Your device could not determine its location. Try searching your address instead.'
  if (err?.code === 3) return 'Getting your location took too long. Try again or search your address.'
  if (err?.code === 0) return 'This browser does not support location. Search your address instead.'
  return 'Could not get your location. Search your address instead.'
}

// Address text -> up to 5 candidate places (India only for now).
export async function geocodeAddress(query) {
  const url = `${NOMINATIM}/search?format=jsonv2&limit=5&countrycodes=in&q=${encodeURIComponent(query)}`
  let res
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' } })
  } catch {
    throw new Error('Address search is unreachable. Check your internet connection.')
  }
  if (!res.ok) throw new Error('Address search is busy right now. Please try again in a moment.')
  const rows = await res.json()
  return rows.map((r) => ({ label: r.display_name, lat: parseFloat(r.lat), lng: parseFloat(r.lon) }))
}

// Coordinates -> readable address. Returns null if it fails (we then show the coordinates).
export async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(`${NOMINATIM}/reverse?format=jsonv2&lat=${lat}&lon=${lng}`, {
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return null
    const data = await res.json()
    return data.display_name || null
  } catch {
    return null
  }
}
