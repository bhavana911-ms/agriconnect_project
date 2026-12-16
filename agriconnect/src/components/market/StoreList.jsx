// Nearby Kirana stores with distance, opening hours and a select button.
import { formatTime, openStatus } from '../../lib/hours'
import { formatKm } from '../../lib/format'

// Be honest about the distance type: road distance if we have it, else straight-line.
export function distanceLabel(hub) {
  if (hub.road_km != null) return `${formatKm(hub.road_km)} km by road`
  return `${formatKm(hub.distance_km)} km straight-line`
}

export default function StoreList({ hubs, selectedId, onSelect }) {
  return (
    <ul className="space-y-3">
      {hubs.map((h) => {
        const status = openStatus(h.opens_at, h.closes_at)
        const selected = h.hub_id === selectedId
        return (
          <li key={h.hub_id}
            className={`rounded-xl border p-4 shadow-sm ${selected ? 'border-shop-600 bg-shop-50' : 'border-slate-200 bg-white'}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold text-slate-900">{h.store_name}</h3>
                <p className="text-xs text-slate-500">Owner: {h.owner_name}</p>
              </div>
              <span className="shrink-0 rounded-full bg-sky2-50 px-2.5 py-1 text-xs font-semibold text-sky2-700">
                {distanceLabel(h)}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-600">{h.address}</p>
            <p className="mt-1 text-sm">
              <span className={status.open ? 'font-medium text-green-700' : 'font-medium text-red-600'}>{status.text}</span>
              <span className="text-slate-400"> · {formatTime(h.opens_at)} – {formatTime(h.closes_at)}</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {h.pickup_facility} · <a className="text-sky2-600 hover:underline" href={`tel:${h.phone}`}>{h.phone}</a>
            </p>
            <button onClick={() => onSelect(h)} disabled={selected}
              className={`mt-3 rounded-lg px-4 py-2 text-sm font-semibold ${
                selected ? 'bg-shop-600 text-white' : 'border border-shop-600 text-shop-700 hover:bg-shop-50'
              }`}>
              {selected ? 'Selected pickup store ✓' : 'Pick up from here'}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
