// Kirana store dashboard: incoming shipments, goods at the store, customer pickups, commission.
// Everything is live (Supabase Realtime) and every action is checked by the database.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import DashboardShell, { InfoCard, StatCard } from '../../components/common/DashboardShell'
import Alert from '../../components/common/Alert'
import { Spinner } from '../../components/common/Spinner'
import { useAuth } from '../../context/useAuth'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import { confirmPickup, fetchHubOrders, fetchHubStats, updateBatchStatus } from '../../services/orderService'
import { HUB_NAV } from '../../lib/navItems'
import { formatTime, openStatus } from '../../lib/hours'
import { formatDate, formatDateTime, formatINR } from '../../lib/format'
import { statusLabel, statusRank } from '../../lib/orderStatus'

const INCOMING = ['placed', 'confirmed', 'preparing', 'ready_for_dispatch', 'dispatched']
const round2 = (n) => Math.round(n * 100) / 100

// Combine orders from the same farmer for the same delivery date into one "shipment"
function groupShipments(orders, statuses) {
  const map = new Map()
  orders
    .filter((o) => o.payment_status === 'paid' && statuses.includes(o.status))
    .forEach((o) => {
      const key = `${o.farmer_id}|${o.delivery_date}`
      if (!map.has(key)) {
        map.set(key, { key, farmerId: o.farmer_id, farmerName: o.farmers?.full_name || 'Farmer', date: o.delivery_date, orders: [], crops: {} })
      }
      const g = map.get(key)
      g.orders.push(o)
      o.order_items.forEach((i) => {
        g.crops[i.crop_name] = round2((g.crops[i.crop_name] || 0) + Number(i.qty_kg))
      })
    })
  return [...map.values()]
    .map((g) => ({ ...g, totalKg: round2(Object.values(g.crops).reduce((a, b) => a + b, 0)) }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

function dispatchInfo(g) {
  const dispatched = g.orders.filter((o) => o.status === 'dispatched').length
  if (dispatched === g.orders.length) return { text: 'Dispatched: on its way', cls: 'bg-sky2-100 text-sky2-700', dispatched }
  const lowest = g.orders.reduce((m, o) => (statusRank(o.status) < statusRank(m.status) ? o : m)).status
  const text = dispatched > 0
    ? `Partly dispatched (${dispatched} of ${g.orders.length} orders)`
    : `Not dispatched yet · ${statusLabel(lowest)}`
  return { text, cls: 'bg-amber-100 text-amber-800', dispatched }
}

function CropLines({ crops }) {
  return (
    <ul className="mt-2 divide-y divide-slate-100 text-sm">
      {Object.entries(crops).map(([name, kg]) => (
        <li key={name} className="flex justify-between py-1.5"><span>{name}</span><b>{kg} kg</b></li>
      ))}
    </ul>
  )
}

function PickupRow({ order, onConfirm }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit pickup code the customer shows you.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await onConfirm(order, code)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{order.customer_name}</p>
          <p className="text-xs text-slate-500">Order #{order.id.slice(0, 8).toUpperCase()} · from {order.farmers?.full_name}</p>
        </div>
        <span className="rounded-full bg-sky2-100 px-3 py-1 text-xs font-semibold text-sky2-700">Ready for pickup</span>
      </div>
      <ul className="mt-2 text-sm">
        {order.order_items.map((i) => (
          <li key={i.id} className="flex justify-between py-0.5"><span>{i.crop_name}</span><b>{Number(i.qty_kg)} kg</b></li>
        ))}
      </ul>
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-start gap-2">
        <div>
          <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric" placeholder="6-digit pickup code" aria-label="Pickup code"
            className="w-44 rounded-lg border border-slate-300 px-3 py-2 text-sm tracking-widest" />
          {error && <p className="mt-1 max-w-xs text-xs text-red-600">{error}</p>}
        </div>
        <button type="submit" disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-hub-600 px-4 py-2 text-sm font-semibold text-white hover:bg-hub-700 disabled:opacity-60">
          {busy && <Spinner small />} Confirm pickup
        </button>
      </form>
    </article>
  )
}

export default function HubDashboard() {
  const { account, user } = useAuth()
  const { profile, roleData: hub } = account
  const status = openStatus(hub.opens_at, hub.closes_at)

  const [data, setData] = useState({ orders: null, stats: null })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyKey, setBusyKey] = useState('')

  const load = useCallback(async () => {
    try {
      const [orders, stats] = await Promise.all([fetchHubOrders(hub.id), fetchHubStats()])
      setData({ orders, stats })
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [hub.id])

  useEffect(() => {
    load()
  }, [load])

  useRealtimeTable({
    channel: `hub-orders-${hub.id}`,
    table: 'orders',
    filter: `hub_id=eq.${hub.id}`,
    onEvent: load,
  })

  const { orders, stats } = data
  const incoming = useMemo(() => (orders ? groupShipments(orders, INCOMING) : []), [orders])
  const atStore = useMemo(() => (orders ? groupShipments(orders, ['received_at_hub']) : []), [orders])
  const pickups = useMemo(() => (orders || []).filter((o) => o.status === 'ready_for_pickup'), [orders])
  const collected = useMemo(() => (orders || []).filter((o) => o.status === 'collected').slice(0, 8), [orders])

  async function moveShipment(g, nextStatus) {
    const key = `${g.key}-${nextStatus}`
    setBusyKey(key)
    setError('')
    setNotice('')
    try {
      const n = await updateBatchStatus({ hubId: hub.id, date: g.date, status: nextStatus, farmerId: g.farmerId })
      setNotice(`${n} order${n === 1 ? '' : 's'} updated to "${statusLabel(nextStatus)}". Customers have been notified.`)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyKey('')
    }
  }

  async function handleConfirmPickup(order, code) {
    await confirmPickup(order.id, code)
    setNotice(`Pickup confirmed for ${order.customer_name}.`)
    await load()
  }

  return (
    <DashboardShell theme="hub" name={profile.full_name} navItems={HUB_NAV}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">{hub.store_name}</h1>
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${status.open ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`}>
          {status.text}
        </span>
      </div>

      <div className="mb-4 space-y-2">
        {notice && <Alert type="success">{notice}</Alert>}
        {error && <Alert type="error">{error}</Alert>}
      </div>

      {!stats && !error && <div className="text-hub-600"><Spinner /></div>}

      {stats && (
        <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatCard label="Incoming orders" value={stats.incoming_orders} hint="Not yet received" />
          <StatCard label="Expected kilograms" value={`${Number(stats.expected_kg)} kg`} />
          <StatCard label="Pending customer pickups" value={stats.pending_pickups} />
          <StatCard label="Completed pickups" value={stats.completed_pickups} />
          <StatCard label="Commission earned" value={formatINR(stats.commission_earned)} hint="10% of collected orders (demo)" />
          <StatCard label="Commission pending" value={formatINR(stats.commission_pending)} hint="Paid when customers collect" />
        </div>
      )}

      {/* 1. Incoming shipments */}
      <section className="mb-8">
        <h2 className="mb-1 text-lg font-bold text-slate-900">Incoming shipments</h2>
        <p className="mb-3 text-sm text-slate-500">Quantities are the actual totals ordered from each farmer.</p>
        {orders && incoming.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            No incoming shipments right now.
          </p>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {incoming.map((g) => {
            const info = dispatchInfo(g)
            const key = `${g.key}-received_at_hub`
            return (
              <article key={g.key} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">🚜 {g.farmerName}</h3>
                    <p className="text-xs text-slate-500">Expected: {formatDate(g.date)} · {g.orders.length} order{g.orders.length === 1 ? '' : 's'}</p>
                  </div>
                  <p className="text-xl font-extrabold text-hub-700">{g.totalKg} kg</p>
                </div>
                <CropLines crops={g.crops} />
                <p className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-semibold ${info.cls}`}>{info.text}</p>
                {info.dispatched > 0 && (
                  <button onClick={() => moveShipment(g, 'received_at_hub')} disabled={busyKey === key}
                    className="mt-3 flex items-center gap-2 rounded-lg bg-hub-600 px-4 py-2 text-sm font-semibold text-white hover:bg-hub-700 disabled:opacity-60">
                    {busyKey === key && <Spinner small />} Mark {info.dispatched} dispatched order{info.dispatched === 1 ? '' : 's'} as received
                  </button>
                )}
              </article>
            )
          })}
        </div>
      </section>

      {/* 2. At the store, not yet ready */}
      {atStore.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-1 text-lg font-bold text-slate-900">Received at your store</h2>
          <p className="mb-3 text-sm text-slate-500">Tell customers when their produce is ready to collect.</p>
          <div className="grid gap-4 md:grid-cols-2">
            {atStore.map((g) => {
              const key = `${g.key}-ready_for_pickup`
              return (
                <article key={g.key} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold">📦 {g.farmerName}</h3>
                      <p className="text-xs text-slate-500">{formatDate(g.date)} · {g.orders.length} order{g.orders.length === 1 ? '' : 's'}</p>
                    </div>
                    <p className="text-xl font-extrabold text-hub-700">{g.totalKg} kg</p>
                  </div>
                  <CropLines crops={g.crops} />
                  <button onClick={() => moveShipment(g, 'ready_for_pickup')} disabled={busyKey === key}
                    className="mt-3 flex items-center gap-2 rounded-lg bg-hub-600 px-4 py-2 text-sm font-semibold text-white hover:bg-hub-700 disabled:opacity-60">
                    {busyKey === key && <Spinner small />} Mark ready for pickup
                  </button>
                </article>
              )
            })}
          </div>
        </section>
      )}

      {/* 3. Customer pickups */}
      <section className="mb-8">
        <h2 className="mb-1 text-lg font-bold text-slate-900">Customer pickups</h2>
        <p className="mb-3 text-sm text-slate-500">
          Ask the customer for their 6-digit pickup code, type it in, and hand over the produce. A pickup can only be confirmed once.
        </p>
        {orders && pickups.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            No customers waiting to collect.
          </p>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {pickups.map((o) => <PickupRow key={o.id} order={o} onConfirm={handleConfirmPickup} />)}
        </div>
      </section>

      {/* 4. Recently collected */}
      {collected.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-bold text-slate-900">Recently collected</h2>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white text-sm shadow-sm">
            {collected.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <span>
                  <b>{o.customer_name}</b> · {o.order_items.map((i) => `${Number(i.qty_kg)} kg ${i.crop_name}`).join(', ')}
                </span>
                <span className="text-xs text-green-700">✓ Collected · {formatDateTime(o.updated_at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <InfoCard title="Store details" rows={[
        ['Store name', hub.store_name],
        ['Owner', hub.owner_name],
        ['Phone', hub.phone],
        ['Email', user.email],
        ['Address', hub.address],
        ['Opening hours', `${formatTime(hub.opens_at)} – ${formatTime(hub.closes_at)}`],
        ['Pickup facility', hub.pickup_facility],
        ['Status', hub.is_active ? 'Active: visible to customers' : 'Inactive: hidden from customers'],
      ]} />
      <p className="mt-3 text-sm text-slate-500">
        Wrong location or timings? <Link to="/hub/settings" className="font-semibold text-hub-700 underline">Update store settings</Link>.
      </p>
    </DashboardShell>
  )
}
