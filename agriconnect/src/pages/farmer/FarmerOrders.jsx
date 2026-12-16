// The farmer's orders: move each one through the delivery steps. Live updates both ways.
import { useCallback, useEffect, useState } from 'react'
import DashboardShell from '../../components/common/DashboardShell'
import Alert from '../../components/common/Alert'
import OrderTracker from '../../components/common/OrderTracker'
import { Spinner } from '../../components/common/Spinner'
import { useAuth } from '../../context/useAuth'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import { fetchFarmerOrders, updateOrderStatus } from '../../services/orderService'
import { FARMER_NAV } from '../../lib/navItems'
import { FARMER_ACTIONS, statusBadgeClass, statusLabel } from '../../lib/orderStatus'
import { formatDate, formatDateTime, formatINR } from '../../lib/format'

const TABS = [
  { key: 'active', label: 'Active' },
  { key: 'done', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
]

const WAITING_TEXT = {
  dispatched: 'On its way. Waiting for the store to receive it.',
  received_at_hub: 'Received at the store. They will mark it ready for pickup.',
  ready_for_pickup: 'Ready. Waiting for the customer to collect it.',
}

export default function FarmerOrders() {
  const { account, user } = useAuth()
  const [orders, setOrders] = useState(null)
  const [tab, setTab] = useState('active')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    try {
      setOrders(await fetchFarmerOrders(user.id))
    } catch (err) {
      setError(err.message)
    }
  }, [user.id])

  useEffect(() => {
    load()
  }, [load])

  useRealtimeTable({
    channel: `farmer-orders-${user.id}`,
    table: 'orders',
    filter: `farmer_id=eq.${user.id}`,
    onEvent: load,
  })

  async function advance(order, next) {
    setBusyId(order.id)
    setError('')
    try {
      await updateOrderStatus(order.id, next)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const inTab = (o) =>
    tab === 'cancelled' ? o.status === 'cancelled'
      : tab === 'done' ? o.status === 'collected'
        : o.status !== 'cancelled' && o.status !== 'collected'
  const shown = orders?.filter(inTab) ?? []

  return (
    <DashboardShell theme="farmer" name={account.profile.full_name} navItems={FARMER_NAV}>
      <h1 className="mb-1 text-2xl font-bold text-slate-900">Orders</h1>
      <p className="mb-4 text-sm text-slate-500">New orders and status changes appear here automatically.</p>

      <div className="mb-4 flex gap-2">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${tab === t.key ? 'bg-farm-600 text-white' : 'border border-slate-300 bg-white hover:bg-slate-50'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className="mb-4"><Alert type="error">{error}</Alert></div>}
      {orders === null && !error && <div className="text-farm-600"><Spinner /></div>}

      {orders && shown.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <div className="text-4xl">📭</div>
          <p className="mt-2 font-semibold">{tab === 'active' ? 'No active orders' : tab === 'done' ? 'No completed orders yet' : 'No cancelled orders'}</p>
          {tab === 'active' && <p className="mt-1 text-sm text-slate-500">When a customer orders your crops, it will show up here.</p>}
        </div>
      )}

      <div className="space-y-4">
        {shown.map((o) => {
          const action = FARMER_ACTIONS[o.status]
          return (
            <article key={o.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{o.customer_name}</p>
                  <p className="text-xs text-slate-500">
                    Order #{o.id.slice(0, 8).toUpperCase()} · placed {formatDateTime(o.created_at)}
                  </p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusBadgeClass(o.status)}`}>{statusLabel(o.status)}</span>
              </div>

              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {o.order_items.map((i) => (
                  <li key={i.id} className="flex justify-between py-1.5">
                    <span>{i.crop_name} · <b>{Number(i.qty_kg)} kg</b></span>
                    <span>{formatINR(i.line_total)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-sm">
                <span className="text-slate-500">
                  Pickup hub: <b className="text-slate-700">{o.pickup_hubs?.store_name || '—'}</b> · deliver on {formatDate(o.delivery_date)}
                </span>
                <span className="font-bold">{formatINR(o.total_amount)}</span>
              </div>

              {tab === 'active' && (
                <>
                  <div className="mt-4"><OrderTracker status={o.status} /></div>
                  <div className="mt-3">
                    {action ? (
                      <button onClick={() => advance(o, action.next)} disabled={busyId === o.id}
                        className="inline-flex items-center gap-2 rounded-lg bg-farm-600 px-4 py-2 text-sm font-semibold text-white hover:bg-farm-700 disabled:opacity-60">
                        {busyId === o.id && <Spinner small />} {action.label}
                      </button>
                    ) : (
                      <p className="text-sm text-slate-500">{WAITING_TEXT[o.status]}</p>
                    )}
                  </div>
                </>
              )}
            </article>
          )
        })}
      </div>
    </DashboardShell>
  )
}
