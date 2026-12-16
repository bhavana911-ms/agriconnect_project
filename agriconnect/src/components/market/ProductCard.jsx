import StarRating from '../common/StarRating'
import { formatDate, formatINR, formatKm } from '../../lib/format'

export default function ProductCard({ crop, onOpen, onAdd }) {
  return (
    <article
      onClick={() => onOpen(crop)}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
    >
      <div className="relative aspect-square bg-slate-100">
        {crop.image_url ? (
          <img src={crop.image_url} alt={crop.crop_name} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-6xl">🥬</div>
        )}
        <div className="absolute left-2 top-2 flex gap-1">
          {crop.is_organic && <span className="rounded bg-green-600 px-2 py-0.5 text-xs font-semibold text-white">Organic</span>}
          <span className="rounded bg-white/90 px-2 py-0.5 text-xs font-semibold text-slate-700">Grade {crop.grade}</span>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-3">
        <h3 className="truncate font-semibold text-slate-900 group-hover:text-shop-700">{crop.crop_name}</h3>
        <p className="truncate text-xs text-slate-500">by {crop.farmer_name}</p>
        <div className="mt-1"><StarRating rating={crop.farmer_rating} count={crop.farmer_rating_count} /></div>
        <p className="mt-2 text-lg font-bold text-slate-900">
          {formatINR(crop.price_per_kg)}<span className="text-xs font-normal text-slate-500"> / kg</span>
        </p>
        <p className="text-xs text-slate-600">{Number(crop.available_qty)} kg available</p>
        <p className="mt-1 text-xs text-slate-500">🚜 Farm is {formatKm(crop.farm_to_hub_km)} km from this store</p>
        {crop.harvest_date && <p className="text-xs text-slate-500">Harvested {formatDate(crop.harvest_date)}</p>}
        {crop.freshness && <p className="text-xs text-green-700">{crop.freshness}</p>}
        <button
          onClick={(e) => {
            e.stopPropagation()
            onAdd(crop, 1)
          }}
          className="mt-3 rounded-lg bg-shop-600 px-3 py-2 text-sm font-semibold text-white hover:bg-shop-700"
        >
          Add 1 kg to cart
        </button>
      </div>
    </article>
  )
}
