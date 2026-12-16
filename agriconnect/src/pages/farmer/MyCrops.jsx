// "My Crops": the farmer's listings, like a seller dashboard.
import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import DashboardShell from '../../components/common/DashboardShell'
import Alert from '../../components/common/Alert'
import { Spinner } from '../../components/common/Spinner'
import { useAuth } from '../../context/useAuth'
import { deleteCrop, fetchMyCrops, setCropActive } from '../../services/cropService'
import { FARMER_NAV } from '../../lib/navItems'
import { formatDate, formatINR, stockStatus } from '../../lib/format'

export default function MyCrops() {
  const { account, user } = useAuth()
  const location = useLocation()
  const [crops, setCrops] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(location.state?.notice || '')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    try {
      setCrops(await fetchMyCrops(user.id))
    } catch (e) {
      setError(e.message)
    }
  }, [user.id])

  useEffect(() => {
    load()
  }, [load])

  async function toggle(crop) {
    setBusyId(crop.id)
    setError('')
    try {
      await setCropActive(crop.id, user.id, !crop.is_active)
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusyId(null)
    }
  }

  async function remove(crop) {
    if (!window.confirm(`Delete "${crop.name}"? This cannot be undone.`)) return
    setBusyId(crop.id)
    setError('')
    setNotice('')
    try {
      const result = await deleteCrop(crop, user.id)
      setNotice(
        result.archived
          ? `"${crop.name}" already has orders, so it was hidden from customers instead of deleted.`
          : `"${crop.name}" was deleted.`
      )
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <DashboardShell theme="farmer" name={account.profile.full_name} navItems={FARMER_NAV}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">My crops</h1>
        <Link to="/farmer/crops/new"
          className="rounded-lg bg-farm-600 px-4 py-2 text-sm font-semibold text-white hover:bg-farm-700">
          + Add crop
        </Link>
      </div>

      <div className="mb-4 space-y-2">
        {notice && <Alert type="success">{notice}</Alert>}
        {error && <Alert type="error">{error}</Alert>}
      </div>

      {crops === null && !error && <div className="text-farm-600"><Spinner /></div>}

      {crops && crops.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <div className="text-4xl">🥬</div>
          <p className="mt-2 font-semibold">No crops listed yet</p>
          <p className="mt-1 text-sm text-slate-500">Add a crop with a photo, price and quantity to start selling.</p>
          <Link to="/farmer/crops/new"
            className="mt-4 inline-block rounded-lg bg-farm-600 px-4 py-2 text-sm font-semibold text-white hover:bg-farm-700">
            Add your first crop
          </Link>
        </div>
      )}

      {crops && crops.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {crops.map((c) => {
            const status = stockStatus(c)
            return (
              <article key={c.id} className="flex overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="h-auto w-32 shrink-0 bg-slate-100">
                  {c.image_url ? (
                    <img src={c.image_url} alt={c.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-4xl">🥬</div>
                  )}
                </div>
                <div className="min-w-0 flex-1 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="truncate font-semibold text-slate-900">{c.name}</h2>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${status.cls}`}>{status.label}</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {c.crop_categories?.name || 'No category'} · Grade {c.grade}{c.is_organic ? ' · Organic' : ''}
                  </p>
                  <p className="mt-2 text-lg font-bold text-farm-700">{formatINR(c.price_per_kg)}<span className="text-xs font-normal text-slate-500"> / kg</span></p>
                  <dl className="mt-1 grid grid-cols-2 gap-x-3 text-xs text-slate-600">
                    <div>Remaining: <b>{Number(c.available_qty)} kg</b></div>
                    <div>Ordered: <b>{c.total_ordered_kg} kg</b></div>
                    <div>Delivers: <b>{c.max_delivery_km ? `${c.max_delivery_km} km` : 'farm radius'}</b></div>
                    <div>{c.harvest_date ? `Harvest: ${formatDate(c.harvest_date)}` : ''}</div>
                  </dl>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link to={`/farmer/crops/${c.id}/edit`}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50">Edit</Link>
                    <button onClick={() => toggle(c)} disabled={busyId === c.id}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-60">
                      {c.is_active ? 'Hide' : 'Show'}
                    </button>
                    <button onClick={() => remove(c)} disabled={busyId === c.id}
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60">
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </DashboardShell>
  )
}
