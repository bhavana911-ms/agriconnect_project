// "Today's Delivery Summary": how much the farmer must deliver, per crop and per Kirana store,
// plus the combined (group) orders and one-click status steps for a whole store's delivery.
// Everything is calculated by the database from real orders.
import { useCallback, useEffect, useMemo, useState } from 'react'
import DashboardShell, { StatCard } from '../../components/common/DashboardShell'
import Alert from '../../components/common/Alert'
import { Spinner } from '../../components/common/Spinner'
import { useAuth } from '../../context/useAuth'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import { fetchDeliverySummary, fetchGroupOrders, fetchUpcomingTotals } from '../../services/summaryService'
import { fetchOrdersForDate, updateBatchStatus } from '../../services/orderService'
import { FARMER_NAV } from '../../lib/navItems'
import { FARMER_ACTIONS, statusLabel } from '../../lib/orderStatus'
import { addDays, formatDate, formatINR, todayIST } from '../../lib/format'

export default function DeliverySummary() {
  const { account, user } = useAuth()
  const today = todayIST()
  const [date, setDate] = useState(today)
  const [data, setData] = useState({ summary: null, groups: [], upcoming: {}, orders: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyKey, setBusyKey] = useState('')

  const load = useCallback(async () => {
    try {
      const [summary, groups, upcoming, orders] = await Promise.all([
        fetchDeliverySummary(date),
        fetchGroupOrders(user.id, date),
        fetchUpcomingTotals(user.id, today),
        fetchOrdersForDate(user.id, date),
      ])
      setData({ summary, groups, upcoming, orders })
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [date, user.id, today])

  useEffect(() => {
    load()
  }, [load])

  // New, cancelled or changed orders update the numbers instantly
  useRealtimeTable({
    channel: `delivery-summary-${user.id}`,
    table: 'orders',
    filter: `farmer_id=eq.${user.id}`,
    onEvent: load,
  })

  function selectDate(d) {
    if (!d || d === date) return
    setLoading(true)
    setDate(d)
  }

  async function advanceAll(hubId, nextStatus) {
    const key = `${hubId}-${nextStatus}`
    setBusyKey(key)
    setError('')
    try {
      await updateBatchStatus({ hubId, date, status: nextStatus })
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyKey('')
    }
  }

  const dayLabel = (d) => (d === today ? 'Today' : d === addDays(today, 1) ? 'Tomorrow' : formatDate(d))

  const chips = useMemo(() => {
    const dates = new Set([today, addDays(today, 1), date, ...Object.keys(data.upcoming)])
    return [...dates].sort()
  }, [today, date, data.upcoming])

  // status counts per hub, e.g. { hubId: { placed: 2, confirmed: 1 } }
  const statusByHub = useMemo(() => {
    const m = {}
    data.orders.forEach((o) => {
      m[o.hub_id] = m[o.hub_id] || {}
      m[o.hub_id][o.status] = (m[o.hub_id][o.status] || 0) + 1
    })
    return m
  }, [data.orders])

  const { summary, groups } = data
  const isToday = date === today

  return (
    <DashboardShell theme="farmer" name={account.profile.full_name} navItems={FARMER_NAV}>
      <h1 className="text-2xl font-bold uppercase tracking-wide text-slate-900">
        {isToday ? "Today's delivery summary" : 'Delivery summary'}
      </h1>
      <p className="mb-4 text-sm text-slate-500">
        Date: <b className="text-slate-700">{formatDate(date)}</b> · calculated from confirmed, paid orders only
      </p>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {chips.map((d) => (
          <button key={d} onClick={() => selectDate(d)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${d === date ? 'bg-farm-600 text-white' : 'border border-slate-300 bg-white hover:bg-slate-50'}`}>
            {dayLabel(d)}
            {data.upcoming[d] != null && <span className="ml-1 opacity-80">· {data.upcoming[d]} kg</span>}
          </button>
        ))}
        <input type="date" value={date} onChange={(e) => selectDate(e.target.value)}
          aria-label="Pick another date" className="rounded-lg border border-slate-300 px-2 py-1 text-sm" />
      </div>

      {error && <div className="mb-4"><Alert type="error">{error}</Alert></div>}
      {loading && !summary && <div className="text-farm-600"><Spinner /></div>}

      {summary && (
        <div className={loading ? 'opacity-60 transition' : 'transition'}>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <div className="col-span-2 rounded-xl bg-farm-600 p-5 text-white shadow-sm lg:col-span-1">
              <p className="text-xs uppercase tracking-wide opacity-80">Total to deliver</p>
              <p className="mt-1 text-4xl font-extrabold">{Number(summary.total_kg)} kg</p>
            </div>
            <StatCard label="Total orders" value={summary.total_orders} />
            <StatCard label="Customers" value={summary.total_customers} />
            <StatCard label="Order value" value={formatINR(summary.total_value)} />
            <StatCard label="Pending deliveries" value={summary.pending_deliveries} hint="Not dispatched yet" />
            <StatCard label="Completed deliveries" value={summary.completed_deliveries} hint="Dispatched or later" />
          </div>

          {summary.total_orders === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <div className="text-4xl">🚜</div>
              <p className="mt-2 font-semibold">Nothing to deliver on {formatDate(date)}</p>
              <p className="mt-1 text-sm text-slate-500">Paid orders scheduled for this date will be added up here automatically.</p>
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="mb-3 font-semibold text-slate-900">Crop-wise quantity</h2>
                <ul className="divide-y divide-slate-100 text-sm">
                  {summary.by_crop.map((c) => (
                    <li key={c.crop_name} className="flex justify-between py-2">
                      <span>{c.crop_name}</span><b>{Number(c.total_kg)} kg</b>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex justify-between border-t-2 border-slate-200 pt-3 text-base font-bold">
                  <span>TOTAL</span><span>{Number(summary.total_kg)} KG</span>
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="font-semibold text-slate-900">Hub-wise delivery</h2>
                {summary.by_hub.map((h) => {
                  const counts = statusByHub[h.hub_id] || {}
                  return (
                    <div key={h.hub_id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold">🏪 {h.hub_name}</h3>
                        <span className="rounded-full bg-farm-50 px-2.5 py-1 text-xs font-semibold text-farm-800">
                          {Number(h.total_kg)} kg · {h.order_count} order{h.order_count === 1 ? '' : 's'}
                        </span>
                      </div>
                      <ul className="mt-2 divide-y divide-slate-100 text-sm">
                        {h.crops.map((c) => (
                          <li key={c.crop_name} className="flex justify-between py-1.5">
                            <span>{c.crop_name}</span><span>{Number(c.total_kg)} kg</span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                        {Object.entries(counts).map(([status, n]) => {
                          const action = FARMER_ACTIONS[status]
                          const key = `${h.hub_id}-${action?.next}`
                          return (
                            <div key={status} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                              <span className="text-slate-600">{n} order{n === 1 ? '' : 's'}: <b>{statusLabel(status)}</b></span>
                              {action && (
                                <button onClick={() => advanceAll(h.hub_id, action.next)} disabled={busyKey === key}
                                  className="inline-flex items-center gap-2 rounded-lg bg-farm-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-farm-700 disabled:opacity-60">
                                  {busyKey === key && <Spinner small />} {action.label}: all {n}
                                </button>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </section>
            </div>
          )}

          {groups.length > 0 && (
            <section className="mt-6">
              <h2 className="font-semibold text-slate-900">Combined (group) orders</h2>
              <p className="mb-3 text-sm text-slate-500">
                Orders for the same crop, pickup store and date are added together. The quantity shown is always the
                <b> actual total ordered</b>. Your minimum dispatch quantity is only a target.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {groups.map((g) => {
                  const total = Number(g.total_kg)
                  const target = g.threshold_kg != null ? Number(g.threshold_kg) : null
                  const pct = target ? Math.min(100, Math.round((total / target) * 100)) : 0
                  return (
                    <article key={`${g.crop_id}-${g.hub_id}-${g.campaign_id}`}
                      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold">{g.crop_name}</h3>
                          <p className="text-xs text-slate-500">→ {g.hub_name}</p>
                        </div>
                        <p className="text-2xl font-extrabold text-farm-700">{total} kg</p>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {g.customer_count} customer{g.customer_count === 1 ? '' : 's'} · {g.order_count} order{g.order_count === 1 ? '' : 's'} · {formatINR(g.total_value)}
                      </p>
                      {target ? (
                        <div className="mt-3">
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div className={`h-full ${g.threshold_reached ? 'bg-green-600' : 'bg-amber-500'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <p className={`mt-1 text-xs ${g.threshold_reached ? 'text-green-700' : 'text-amber-700'}`}>
                            {g.threshold_reached
                              ? `Dispatch target reached (${total} of ${target} kg)`
                              : `${total} of ${target} kg · ${Math.round((target - total) * 100) / 100} kg more to reach your target`}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-3 text-xs text-slate-400">No minimum dispatch quantity set for this crop</p>
                      )}
                    </article>
                  )
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </DashboardShell>
  )
}
