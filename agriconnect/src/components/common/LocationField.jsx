// Pick a location in honest ways:
//   1) "Use my current location"  -> real device GPS, only after the browser permission is granted
//   2) Search an address          -> OpenStreetMap search, then pick a result
//   3) (showMap) drag the pin     -> fine-tune the EXACT spot
// The box always says which method produced the coordinates.
import { useState } from 'react'
import {
  geocodeAddress, getCurrentPosition, geolocationErrorMessage, reverseGeocode,
} from '../../services/locationService'
import { Spinner } from './Spinner'
import MapPicker from './MapPicker'

const SOURCE_TEXT = {
  gps: 'Detected with your device GPS',
  search: 'Found by searching the address',
  pin: 'Pin placed manually on the map',
  '': 'Saved location',
}

export default function LocationField({ label, value, onChange, error, showMap = false }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [busy, setBusy] = useState('') // '' | 'gps' | 'search'
  const [message, setMessage] = useState('')

  async function handleGps() {
    setBusy('gps')
    setMessage('')
    setResults([])
    try {
      const pos = await getCurrentPosition()
      const address =
        (await reverseGeocode(pos.lat, pos.lng)) ||
        `GPS location (${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)})`
      onChange({ address, lat: pos.lat, lng: pos.lng, source: 'gps' })
    } catch (err) {
      setMessage(geolocationErrorMessage(err))
    } finally {
      setBusy('')
    }
  }

  async function handleSearch() {
    if (query.trim().length < 3) {
      setMessage('Type at least 3 characters: an area, street or PIN code.')
      return
    }
    setBusy('search')
    setMessage('')
    try {
      const found = await geocodeAddress(query.trim())
      setResults(found)
      if (found.length === 0) setMessage('No match found. Try adding the city name or PIN code.')
    } catch (err) {
      setMessage(err.message)
    } finally {
      setBusy('')
    }
  }

  function pick(r) {
    onChange({ address: r.label, lat: r.lat, lng: r.lng, source: 'search' })
    setResults([])
    setQuery('')
    setMessage('')
  }

  async function handlePinMove(lat, lng) {
    onChange({ address: value.address, lat, lng, source: 'pin' })
    const address = await reverseGeocode(lat, lng)
    if (address) onChange({ address, lat, lng, source: 'pin' })
  }

  const hasLocation = value.lat != null && value.lng != null

  return (
    <div>
      <span className="block text-sm font-medium text-slate-700">{label}</span>

      <div className="mt-1 flex flex-col gap-2 sm:flex-row">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              handleSearch()
            }
          }}
          placeholder="Search area, street or PIN code"
          className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
        />
        <button type="button" onClick={handleSearch} disabled={busy !== ''}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-60">
          {busy === 'search' && <Spinner small />} Search
        </button>
      </div>

      <button type="button" onClick={handleGps} disabled={busy !== ''}
        className="mt-2 inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-60">
        {busy === 'gps' ? <Spinner small /> : '📍'} Use my current location
      </button>

      {message && <p className="mt-2 text-sm text-amber-700">{message}</p>}

      {results.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-sm shadow-sm">
          {results.map((r) => (
            <li key={`${r.lat},${r.lng}`}>
              <button type="button" onClick={() => pick(r)} className="block w-full px-3 py-2 text-left hover:bg-slate-50">
                {r.label}
              </button>
            </li>
          ))}
        </ul>
      )}

      {hasLocation && (
        <div className="mt-3 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">
          <p className="font-medium">Selected location</p>
          <p className="mt-0.5">{value.address}</p>
          <p className="mt-1 text-xs text-green-800">
            {value.lat.toFixed(5)}, {value.lng.toFixed(5)} · {SOURCE_TEXT[value.source] ?? SOURCE_TEXT['']}
          </p>
        </div>
      )}

      {hasLocation && showMap && (
        <div className="mt-3">
          <MapPicker lat={value.lat} lng={value.lng} onMove={handlePinMove} />
          <p className="mt-1 text-xs text-slate-500">
            Drag the pin, or tap the map, to mark the exact spot (for example the shop entrance).
          </p>
        </div>
      )}

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}
