// Farmer creates group-buy campaigns: "deliver to this store on this date, target N kg".
import { useCallback, useEffect, useState } from 'react'
import DashboardShell from '../../components/common/DashboardShell'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import { Spinner } from '../../components/common/Spinner'
import { SelectField, TextField } from '../../components/common/TextField'
import { useAuth } from '../../context/useAuth'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import {
  createCampaign, deleteCampaign, fetchCampaignProgress, fetchHubsForFarmer, fetchMyCampaigns, setCampaignStatus,
} from '../../services/campaignService'
import { FARMER_NAV } from '../../lib/navItems'
import { addDays, formatDate, todayIST } from '../../lib/format'

export default function FarmerCampaigns() {
  const { account, user } = useAuth()
  const today = todayIST()
  const [data, setData] = useState({ campaigns: null, progress: {}, hubs: [] })
  const [form, setForm] = useState({ title: '', hubId: '', date: addDays(today, 1), target: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    try {
      const [campaigns, progress, hubs] = await Promise.all([
        fetchMyCampaigns(user.id), fetchCampaignProgress(user.id), fetchHubsForFarmer(),
      ])
      setData({ campaigns, progress, hubs })
      setForm((f) => (f.hubId || hubs.length === 0 ? f : { ...f, hubId: hubs[0].hub_id }))
    } catch (err) {
      setError(err.message)
    }
  }, [user.id])

  useEffect(() => {
    load()
  }, [load])

  useRealtimeTable({
    channel: `farmer-campaigns-${user.id}`, table: 'orders', filter: `farmer_id=eq.${user.id}`, onEvent: load,
  })

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  async function onSubmit(e) {
    e.preventDefault()
    const errs = {}
    if (form.title.trim().length < 2) errs.title = 'Give the campaign a name.'
    if (!form.hubId) errs.hubId = 'Choose a pickup store.'
    if (!form.date || form.date < today) errs.date = 'Choose today or a future date.'
    if (form.target !== '' && !(Number(form.target) > 0)) errs.target = 'Enter a number above 0, or leave empty.'
    setErrors(errs)
    if (Object.keys(errs).length) return

    setSaving(true)
    setError('')
    setNotice('')
    try {
      await createCampaign({
        farmerId: user.id, hubId: form.hubId, title: form.title.trim(),
        deliveryDate: form.date, threshold: form.target === '' ? null : Number(form.target),
      })
      setNotice('Campaign created. New orders for that store and date will join it automatically.')
      setForm((f) => ({ ...f, title: '', target: '' }))
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function act(id, fn, message) {
    setBusyId(id)
    setError('')
    setNotice('')
    try {
      await fn()
      if (message) setNotice(message)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const { campaigns, progress, hubs } = data

  return (
    <DashboardShell theme="farmer" name={account.profile.full_name} navItems={FARMER_NAV}>
      <h1 className="mb-1 text-2xl font-bold text-slate-900">Group-buy campaigns</h1>
      <p className="mb-4 text-sm text-slate-500">
        Plan one delivery trip to a Kirana store on a date, with a target quantity. Orders placed while the campaign is
        open (for that store and date) are added to it automatically. The target is only a goal: you always see the
        actual total ordered.
      </p>

      <div className="mb-4 space-y-2">
        {notice && <Alert type="success">{notice}</Alert>}
        {error && <Alert type="error">{error}</Alert>}
      </div>

      <form onSubmit={onSubmit} noValidate className="mb-8 space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">New campaign</h2>
        {hubs.length === 0 && data.campaigns !== null && (
          <Alert type="info">No active pickup stores are inside your delivery radius yet, so you cannot create a campaign.</Alert>
        )}
        <TextField label="Campaign name" name="title" value={form.title} onChange={onChange}
          error={errors.title} placeholder="e.g. Weekend vegetable run" />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Pickup store" name="hubId" value={form.hubId} onChange={onChange}
            error={errors.hubId}
            options={[{ value: '', label: 'Select a store' }, ...hubs.map((h) => ({ value: h.hub_id, label: `${h.store_name} (${h.distance_km.toFixed(1)} km)` }))]} />
          <TextField label="Delivery date" name="date" type="date" min={today} value={form.date}
            onChange={onChange} error={errors.date} />
        </div>
        <div>
          <TextField label="Target quantity (kg, optional)" name="target" type="number" min="0" step="0.5"
            value={form.target} onChange={onChange} error={errors.target} />
          <div className="mt-2 flex flex-wrap gap-2">
            {[20, 30, 40, 50].map((n) => (
              <button key={n} type="button" onClick={() => setForm((f) => ({ ...f, target: String(n) }))}
                className={`rounded-full px-3 py-1 text-xs font-medium ${Number(form.target) === n ? 'bg-farm-600 text-white' : 'border border-slate-300 hover:bg-slate-50'}`}>
                {n} kg
              </button>
            ))}
            <button type="button" onClick={() => setForm((f) => ({ ...f, target: '' }))}
              className="rounded-full border border-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-50">No target</button>
            <span className="self-center text-xs text-slate-400">or type any number</span>
          </div>
        </div>
        <Button type="submit" theme="farmer" loading={saving} disabled={hubs.length === 0}>Create campaign</Button>
      </form>

      {campaigns === null && !error && <div className="text-farm-600"><Spinner /></div>}
      {campaigns && campaigns.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No campaigns yet.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {campaigns?.map((c) => {
          const p = progress[c.id] || { kg: 0, orders: 0, customers: 0 }
          const target = c.dispatch_threshold_kg != null ? Number(c.dispatch_threshold_kg) : null
          const pct = target ? Math.min(100, Math.round((p.kg / target) * 100)) : 0
          const reached = target != null && p.kg >= target
          return (
            <article key={c.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold">{c.title}</h3>
                  <p className="text-xs text-slate-500">→ {c.pickup_hubs?.store_name} · {formatDate(c.delivery_date)}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${c.status === 'open' ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600'}`}>
                  {c.status === 'open' ? 'Open' : 'Closed'}
                </span>
              </div>
              <p className="mt-3 text-3xl font-extrabold text-farm-700">{p.kg} kg</p>
              <p className="text-xs text-slate-500">{p.customers} customer{p.customers === 1 ? '' : 's'} · {p.orders} order{p.orders === 1 ? '' : 's'} (actual total ordered)</p>
              {target ? (
                <div className="mt-3">
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full ${reached ? 'bg-green-600' : 'bg-amber-500'}`} style={{ width: `${pct}%` }} />
                  </div>
                  <p className={`mt-1 text-xs ${reached ? 'text-green-700' : 'text-amber-700'}`}>
                    {reached ? `Target reached (${p.kg} of ${target} kg)` : `${p.kg} of ${target} kg · ${Math.round((target - p.kg) * 100) / 100} kg to go`}
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-400">No target set</p>
              )}
              <div className="mt-3 flex gap-2">
                <button disabled={busyId === c.id}
                  onClick={() => act(c.id, () => setCampaignStatus(c.id, c.status === 'open' ? 'closed' : 'open'))}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-60">
                  {c.status === 'open' ? 'Close campaign' : 'Reopen'}
                </button>
                <button disabled={busyId === c.id}
                  onClick={() => window.confirm('Delete this campaign? Orders stay, they just leave the campaign.') &&
                    act(c.id, () => deleteCampaign(c.id), 'Campaign deleted.')}
                  className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60">
                  Delete
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </DashboardShell>
  )
}
