// Full crop details + farmer contact + quantity picker + other farmers selling the same crop.
import { useEffect, useState } from 'react'
import StarRating from '../common/StarRating'
import { fetchFarmerReviews } from '../../services/reviewService'
import { formatDate, formatINR, formatKm } from '../../lib/format'

export default function ProductModal({ crop, allCrops, hub, onClose, onOpenOther, onAdd }) {
  const [qty, setQty] = useState('1')
  const [reviews, setReviews] = useState([])

  useEffect(() => {
    let cancelled = false
    fetchFarmerReviews(crop.farmer_id, 5)
      .then((r) => !cancelled && setReviews(r))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [crop.farmer_id])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const max = Number(crop.available_qty)
  const qtyNum = Number(qty)
  const qtyValid = qtyNum >= 0.5 && qtyNum <= max

  const key = crop.crop_name.trim().toLowerCase()
  const others = allCrops
    .filter((c) => c.crop_id !== crop.crop_id && c.crop_name.trim().toLowerCase() === key)
    .sort((a, b) => a.price_per_kg - b.price_per_kg)

  const details = [
    ['Category', crop.category_name],
    ['Grade', crop.grade],
    ['Organic', crop.is_organic ? 'Yes' : 'No'],
    ['Harvest date', crop.harvest_date ? formatDate(crop.harvest_date) : null],
    ['Freshness', crop.freshness],
    ['Available', `${max} kg`],
    ['Minimum dispatch', Number(crop.min_dispatch_qty) > 0 ? `${Number(crop.min_dispatch_qty)} kg (group total)` : null],
    ['Farmer delivers within', `${Number(crop.delivery_radius_km)} km`],
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose} role="dialog" aria-modal="true" aria-label={crop.crop_name}>
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 flex justify-end bg-white/90 p-2 backdrop-blur">
          <button onClick={onClose} aria-label="Close"
            className="rounded-full px-3 py-1 text-lg text-slate-500 hover:bg-slate-100">✕</button>
        </div>

        <div className="grid gap-6 px-5 pb-6 sm:grid-cols-2">
          <div className="aspect-square overflow-hidden rounded-xl bg-slate-100">
            {crop.image_url ? (
              <img src={crop.image_url} alt={crop.crop_name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-8xl">🥬</div>
            )}
          </div>

          <div>
            <h2 className="text-2xl font-bold text-slate-900">{crop.crop_name}</h2>
            <p className="mt-1 text-3xl font-bold text-shop-700">
              {formatINR(crop.price_per_kg)}<span className="text-sm font-normal text-slate-500"> / kg</span>
            </p>
            {crop.description && <p className="mt-3 text-sm text-slate-600">{crop.description}</p>}
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {details.filter(([, v]) => v).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs uppercase tracking-wide text-slate-400">{k}</dt>
                  <dd className="text-slate-800">{v}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-5 flex flex-wrap items-end gap-3">
              <label className="text-sm">
                <span className="block text-xs text-slate-500">Quantity (kg)</span>
                <input type="number" min="0.5" max={max} step="0.5" value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </label>
              <button
                disabled={!qtyValid}
                onClick={() => { onAdd(crop, qtyNum); onClose() }}
                className="rounded-lg bg-shop-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-shop-700 disabled:cursor-not-allowed disabled:opacity-50">
                Add to cart · {qtyValid ? formatINR(qtyNum * crop.price_per_kg) : '—'}
              </button>
            </div>
            {!qtyValid && <p className="mt-1 text-xs text-red-600">Enter between 0.5 and {max} kg.</p>}
          </div>

          <section className="rounded-xl border border-slate-200 p-4 sm:col-span-2">
            <h3 className="text-sm font-semibold text-slate-900">Farmer</h3>
            <p className="mt-1 font-medium">{crop.farmer_name}</p>
            <StarRating rating={crop.farmer_rating} count={crop.farmer_rating_count} />
            <p className="mt-1 text-sm text-slate-600">📍 {crop.farm_address}</p>
            {crop.farmer_phone && (
              <p className="mt-1 text-sm">
                📞 <a className="text-sky2-600 hover:underline" href={`tel:${crop.farmer_phone}`}>{crop.farmer_phone}</a>
              </p>
            )}
            <p className="mt-2 text-xs text-slate-500">
              Farm is {formatKm(crop.farm_to_hub_km)} km (straight-line) from {hub.store_name}.
            </p>
          </section>

          {reviews.length > 0 && (
            <section className="sm:col-span-2">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">What customers say about {crop.farmer_name}</h3>
              <ul className="space-y-2">
                {reviews.map((r) => (
                  <li key={r.id} className="rounded-xl border border-slate-200 p-3 text-sm">
                    <p className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-medium">{r.customer_name}</span>
                      <span className="text-amber-500">{'★'.repeat(r.rating)}<span className="text-slate-300">{'★'.repeat(5 - r.rating)}</span></span>
                    </p>
                    <p className="text-xs text-slate-500">Bought {r.crop_name} · {formatDate(r.purchase_date)} · Verified purchase</p>
                    {r.comment && <p className="mt-1 text-slate-700">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {others.length > 0 && (
            <section className="sm:col-span-2">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">Compare: other farmers selling {crop.crop_name}</h3>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {others.map((o) => (
                  <li key={o.crop_id}>
                    <button onClick={() => { setQty('1'); onOpenOther(o) }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50">
                      <span>
                        <span className="block text-sm font-medium">{o.farmer_name}</span>
                        <StarRating rating={o.farmer_rating} count={o.farmer_rating_count} />
                      </span>
                      <span className="text-right">
                        <span className="block font-semibold">{formatINR(o.price_per_kg)}/kg</span>
                        <span className="text-xs text-slate-500">{Number(o.available_qty)} kg · Grade {o.grade}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
