// A map with ONE draggable pin. The user drags it (or taps the map) to mark the exact spot.
import { useEffect, useRef } from 'react'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import '../../lib/leafletSetup'

function TapToMove({ onMove }) {
  useMapEvents({ click: (e) => onMove(e.latlng.lat, e.latlng.lng) })
  return null
}

function Recenter({ lat, lng }) {
  const map = useMap()
  useEffect(() => {
    map.setView([lat, lng], Math.max(map.getZoom(), 16))
  }, [map, lat, lng])
  return null
}

export default function MapPicker({ lat, lng, onMove }) {
  const markerRef = useRef(null)
  return (
    <div className="isolate overflow-hidden rounded-lg border border-slate-200">
      <MapContainer center={[lat, lng]} zoom={16} style={{ height: 280, width: '100%' }} scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker
          draggable
          position={[lat, lng]}
          ref={markerRef}
          eventHandlers={{
            dragend: () => {
              const p = markerRef.current?.getLatLng()
              if (p) onMove(p.lat, p.lng)
            },
          }}
        />
        <TapToMove onMove={onMove} />
        <Recenter lat={lat} lng={lng} />
      </MapContainer>
    </div>
  )
}
