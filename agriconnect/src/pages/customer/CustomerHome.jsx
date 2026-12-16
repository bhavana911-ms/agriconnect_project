// Customer shop: location -> nearby Kirana stores (with distance) -> crops for the chosen store.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { useCart } from '../../context/useCart'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import CustomerHeader from '../../components/market/CustomerHeader'
import StoreList, { distanceLabel } from '../../components/market/StoreList'
import ProductCard from '../../components/market/ProductCard'
import ProductModal from '../../components/market/ProductModal'
import LocationField from '../../components/common/LocationField'
import MapView from '../../components/common/MapView'
import Alert from '../../components/common/Alert'
import { Spinner } from '../../components/common/Spinner'
import { EMPTY_LOCATION } from '../../services/locationService'
import { fetchCategories } from '../../services/cropService'
import { fetchNearbyHubs, fetchRoadDistancesKm } from '../../services/hubService'
import { fetchMarketplace } from '../../services/marketService'
import { saveCustomerLocation, savePreferredHub } from '../../services/customerService'

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'nearest', label: 'Nearest farm' },
  { value: 'rating', label: 'Top rated farmers' },
]

export default function CustomerHome() {
  const { account, user } = useAuth()
  const cart = useCart()
  const { profile, roleData: customer } = account

  const [location, setLocation] = useState(() =>
    customer.lat != null
      ? { address: customer.address || 'Saved location', lat: customer.lat, lng: customer.lng, source: '' }
      : EMPTY_LOCATION
  )
  const [editingLocation, setEditingLocation] = useState(customer.lat == null)
  const [radius, setRadius] = useState(25)
  const [hubs, setHubs] = useState([])
  const [hubsState, setHubsState] = useState({ loading: false, error: '' })
  const [selectedHubId, setSelectedHubId] = useState(customer.preferred_hub_id)
  const [crops, setCrops] = useState([])
  const [cropsState, setCropsState] = useState({ loading: false, error: '' })
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState(null)
  const [sort, setSort] = useState('newest')
  const [organicOnly, setOrganicOnly] = useState(false)
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [openCrop, setOpenCrop] = useState(null)
  const [notice, setNotice] = useState('')
  const [toast, setToast] = useState('')

  // Crop categories (for the chips)
  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {})
  }, [])

  // Nearby stores whenever the location or search radius changes
  useEffect(() => {
    if (location.lat == null) return
    let cancelled = false
    async function load() {
      setHubsState({ loading: true, error: '' })
      try {
        const nearby = await fetchNearbyHubs(location.lat, location.lng, radius)
        const road = await fetchRoadDistancesKm({ lat: location.lat, lng: location.lng }, nearby)
        if (cancelled) return
        setHubs(nearby.map((h) => ({ ...h, road_km: road[h.hub_id] ?? null })))
        setHubsState({ loading: false, error: '' })
      } catch (err) {
        if (!cancelled) setHubsState({ loading: false, error: err.message })
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [location.lat, location.lng, radius])

  const selectedHub = hubs.find((h) => h.hub_id === selectedHubId) || null
  const hubId = selectedHub?.hub_id ?? null

  // Crops for the selected store
  useEffect(() => {
    if (!hubId) return
    let cancelled = false
    async function load() {
      setCropsState({ loading: true, error: '' })
      try {
        const list = await fetchMarketplace(hubId)
        if (cancelled) return
        setCrops(list)
        setCropsState({ loading: false, error: '' })
      } catch (err) {
        if (!cancelled) setCropsState({ loading: false, error: err.message })
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [hubId])

  async function handleLocationChange(loc) {
    setLocation(loc)
    setEditingLocation(false)
    setNotice('')
    try {
      await saveCustomerLocation(user.id, loc)
    } catch (err) {
      setNotice(err.message)
    }
  }

  async function handleSelectHub(hub) {
    if (cart.items.length > 0 && cart.hub && cart.hub.id !== hub.hub_id) {
      if (!window.confirm('Changing your pickup store will empty your cart. Continue?')) return
      cart.clear()
    }
    setSelectedHubId(hub.hub_id)
    setNotice('')
    try {
      await savePreferredHub(user.id, hub.hub_id)
    } catch (err) {
      setNotice(err.message)
    }
  }

  const visibleCrops = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = crops.filter(
      (c) =>
        (!q ||
          c.crop_name.toLowerCase().includes(q) ||
          (c.category_name || '').toLowerCase().includes(q) ||
          (c.farmer_name || '').toLowerCase().includes(q)) &&
        (categoryId == null || c.category_id === categoryId) &&
        (!organicOnly || c.is_organic) &&
        (minPrice === '' || c.price_per_kg >= Number(minPrice)) &&
        (maxPrice === '' || c.price_per_kg <= Number(maxPrice))
    )
    const sorters = {
      price_asc: (a, b) => a.price_per_kg - b.price_per_kg,
      price_desc: (a, b) => b.price_per_kg - a.price_per_kg,
      nearest: (a, b) => a.farm_to_hub_km - b.farm_to_hub_km,
      rating: (a, b) => b.farmer_rating - a.farmer_rating || b.farmer_rating_count - a.farmer_rating_count,
    }
    return sorters[sort] ? [...list].sort(sorters[sort]) : list // 'newest' keeps the database order
  }, [crops, search, categoryId, organicOnly, minPrice, maxPrice, sort])

  // Live stock: when any crop changes (for example someone orders it), reload the list quietly.
  const refreshCrops = useCallback(async () => {
    if (!hubId) return
    try {
      setCrops(await fetchMarketplace(hubId))
    } catch {
      /* keep showing the current list */
    }
  }, [hubId])

  useRealtimeTable({ channel: 'market-crops', table: 'crops', enabled: Boolean(hubId), onEvent: refreshCrops })

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 3500)
    return () => clearTimeout(t)
  }, [toast])

  function handleAdd(crop, qty = 1) {
    if (!selectedHub) return
    if (cart.addItem(crop, selectedHub, qty)) setToast(`Added ${qty} kg ${crop.crop_name} to your cart`)
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <CustomerHeader name={profile.full_name} search={search} onSearch={setSearch} />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6">
        {notice && <Alert type="error">{notice}</Alert>}

        {/* 1. Location */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          {editingLocation ? (
            <>
              <h2 className="mb-1 font-semibold text-slate-900">Where are you?</h2>
              <p className="mb-3 text-sm text-slate-500">
                We use your location only to find Kirana pickup stores near you. If you do not allow GPS, search your area instead.
              </p>
              <LocationField label="Your location" value={location} onChange={handleLocationChange} />
              {location.lat != null && (
                <button onClick={() => setEditingLocation(false)} className="mt-3 text-sm text-slate-500 underline">Cancel</button>
              )}
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wide text-slate-400">Your location</p>
                <p className="truncate text-sm font-medium text-slate-800">📍 {location.address}</p>
                {location.source === 'gps' && <p className="text-xs text-slate-500">Detected with your device GPS</p>}
              </div>
              <button onClick={() => setEditingLocation(true)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50">
                Change location
              </button>
            </div>
          )}
        </section>

        {/* 2. Nearby stores + map */}
        {location.lat != null && !editingLocation && (
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-slate-900">Pickup stores near you</h2>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                Search within
                <select value={radius} onChange={(e) => setRadius(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1">
                  {[5, 10, 25, 50].map((r) => <option key={r} value={r}>{r} km</option>)}
                </select>
              </label>
            </div>

            {hubsState.loading && <div className="text-shop-600"><Spinner /></div>}
            {hubsState.error && <Alert type="error">{hubsState.error}</Alert>}

            {!hubsState.loading && !hubsState.error && hubs.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                No registered pickup stores within {radius} km. Try a bigger distance, or a different location.
              </div>
            )}

            {hubs.length > 0 && (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="max-h-[480px] overflow-y-auto pr-1">
                  <StoreList hubs={hubs} selectedId={hubId} onSelect={handleSelectHub} />
                  <p className="mt-3 text-xs text-slate-400">
                    Distances marked "by road" come from OpenStreetMap routing. "Straight-line" is the direct distance on the map.
                  </p>
                </div>
                <div className="h-[360px] lg:h-[480px]">
                  <MapView center={location} hubs={hubs} selectedId={hubId}
                    onSelect={handleSelectHub} distanceLabel={distanceLabel} />
                </div>
              </div>
            )}
          </section>
        )}

        {/* 3. Crops for the selected store */}
        {location.lat != null && !editingLocation && hubs.length > 0 && (
          <section>
            {!selectedHub ? (
              <div className="rounded-xl border border-dashed border-shop-300 bg-shop-50 p-8 text-center text-sm text-shop-700">
                Choose a pickup store above to see the fresh crops farmers can deliver to it.
              </div>
            ) : (
              <>
                <h2 className="text-xl font-bold text-slate-900">Fresh crops for {selectedHub.store_name}</h2>
                <p className="mb-4 text-sm text-slate-500">
                  Only crops whose farmers can deliver to this store are shown.
                </p>

                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <button onClick={() => setCategoryId(null)}
                    className={`rounded-full px-3 py-1.5 text-sm font-medium ${categoryId == null ? 'bg-shop-600 text-white' : 'border border-slate-300 bg-white hover:bg-slate-50'}`}>
                    All
                  </button>
                  {categories.map((c) => (
                    <button key={c.id} onClick={() => setCategoryId(c.id)}
                      className={`rounded-full px-3 py-1.5 text-sm font-medium ${categoryId === c.id ? 'bg-shop-600 text-white' : 'border border-slate-300 bg-white hover:bg-slate-50'}`}>
                      {c.name}
                    </button>
                  ))}
                </div>

                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={organicOnly} onChange={(e) => setOrganicOnly(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300" />
                    Organic only
                  </label>
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    Price ₹/kg
                    <input type="number" min="0" value={minPrice} onChange={(e) => setMinPrice(e.target.value)}
                      placeholder="Min" aria-label="Minimum price per kg"
                      className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1" />
                    to
                    <input type="number" min="0" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)}
                      placeholder="Max" aria-label="Maximum price per kg"
                      className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1" />
                    {(minPrice !== '' || maxPrice !== '') && (
                      <button onClick={() => { setMinPrice(''); setMaxPrice('') }} className="text-xs text-sky2-600 underline">Clear</button>
                    )}
                  </div>
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    Sort by
                    <select value={sort} onChange={(e) => setSort(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1">
                      {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                  </label>
                </div>

                {cropsState.loading && <div className="text-shop-600"><Spinner /></div>}
                {cropsState.error && <Alert type="error">{cropsState.error}</Alert>}

                {!cropsState.loading && !cropsState.error && crops.length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
                    <div className="text-4xl">🌱</div>
                    <p className="mt-2 font-semibold">No crops available for this store yet</p>
                    <p className="mt-1 text-sm text-slate-500">Farmers who can deliver here have not listed any in-stock crops. Check back soon, or try another store.</p>
                  </div>
                )}

                {crops.length > 0 && visibleCrops.length === 0 && (
                  <p className="rounded-xl bg-white p-6 text-center text-sm text-slate-500">
                    Nothing matches your search or filters.
                  </p>
                )}

                {visibleCrops.length > 0 && (
                  <>
                    <p className="mb-3 text-sm text-slate-500">{visibleCrops.length} crop{visibleCrops.length === 1 ? '' : 's'}</p>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                      {visibleCrops.map((c) => <ProductCard key={c.crop_id} crop={c} onOpen={setOpenCrop} onAdd={handleAdd} />)}
                    </div>
                  </>
                )}
              </>
            )}
          </section>
        )}
      </main>

      {toast && (
        <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl">
          <span>{toast}</span>
          <Link to="/shop/cart" className="font-semibold text-shop-300 underline">View cart</Link>
        </div>
      )}

      {openCrop && selectedHub && (
        <ProductModal crop={openCrop} allCrops={crops} hub={selectedHub}
          onClose={() => setOpenCrop(null)} onOpenOther={setOpenCrop} onAdd={handleAdd} />
      )}
    </div>
  )
}
