// Map of the customer's position + nearby pickup stores.
import { useEffect, useMemo } from 'react'
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import '../../lib/leafletSetup'

function FitBounds({ points }) {
  const map = useMap()
  useEffect(() => {
    if (points.length === 0) return
    map.fitBounds(L.latLngBounds(points), { padding: [30, 30], maxZoom: 15 })
  }, [map, points])
  return null
}

export default function MapView({ center, hubs, selectedId, onSelect, distanceLabel }) {
  const points = useMemo(
    () => [[center.lat, center.lng], ...hubs.map((h) => [h.lat, h.lng])],
    [center.lat, center.lng, hubs]
  )

  return (
    <div className="isolate h-full min-h-[300px] overflow-hidden rounded-xl border border-slate-200">
      <MapContainer center={[center.lat, center.lng]} zoom={13} style={{ height: '100%', width: '100%', minHeight: 300 }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <CircleMarker center={[center.lat, center.lng]} radius={9}
          pathOptions={{ color: '#1F63D6', fillColor: '#2874F0', fillOpacity: 0.9 }}>
          <Popup>Your location</Popup>
        </CircleMarker>
        {hubs.map((h) => (
          <Marker key={h.hub_id} position={[h.lat, h.lng]} zIndexOffset={h.hub_id === selectedId ? 1000 : 0}>
            <Popup>
              <div className="text-sm">
                <p className="font-semibold">{h.store_name}</p>
                <p>{distanceLabel(h)}</p>
                <button onClick={() => onSelect(h)}
                  className="mt-2 rounded bg-orange-600 px-3 py-1 text-xs font-semibold text-white">
                  {h.hub_id === selectedId ? 'Selected ✓' : 'Select this store'}
                </button>
              </div>
            </Popup>
          </Marker>
        ))}
        <FitBounds points={points} />
      </MapContainer>
    </div>
  )
}
