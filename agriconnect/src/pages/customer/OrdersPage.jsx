// The customer's order history: live status tracking, cancel, and rating after pickup.
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import CustomerHeader from '../../components/market/CustomerHeader'
import ReviewBox from '../../components/market/ReviewBox'
import Alert from '../../components/common/Alert'
import OrderTracker from '../../components/common/OrderTracker'
import { Spinner } from '../../components/common/Spinner'
import { useAuth } from '../../context/useAuth'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import { cancelOrder, fetchMyOrders } from '../../services/orderService'
import { fetchMyReviews } from '../../services/reviewService'
import { statusBadgeClass, statusLabel } from '../../lib/orderStatus'
import { formatDate, formatDateTime, formatINR } from '../../lib/format'

export default function OrdersPage() {
  const { account, user } = useAuth()
  const [data, setData] = useState({ orders: null, reviews: {} })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    try {
      const [orders, reviews] = await Promise.all([fetchMyOrders(user.id), fetchMyReviews(user.id)])
      setData({ orders, reviews: Object.fromEntries(reviews.map((r) => [r.order_item_id, r])) })
    } catch (err) {
      setError(err.message)
    }
  }, [user.id])

  useEffect(() => {
    load()
  }, [load])

  // Status changes by the farmer or the hub show up here automatically
  useRealtimeTable({
    channel: `my-orders-${user.id}`,
    table: 'orders',
    filter: `customer_id=eq.${user.id}`,
    onEvent: load,
  })

  async function handleCancel(order) {
    if (!window.confirm('Cancel this order? Your demo payment will be refunded.')) return
    setBusyId(order.id)
    setError('')
    setNotice('')
    try {
      await cancelOrder(order.id)
      setNotice('Order cancelled and the demo payment refunded.')
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const { orders, reviews } = data

  return (
    <div className="min-h-screen bg-slate-50">
      <CustomerHeader name={account.profile.full_name} />
      <main className="mx-auto max-w-4xl px-4 py-6">
        <Link to="/shop" className="text-sm text-slate-500 hover:text-slate-800">← Back to shop</Link>
        <h1 className="mb-4 mt-2 text-2xl font-bold text-slate-900">My orders</h1>

        <div className="mb-4 space-y-2">
          {notice && <Alert type="success">{notice}</Alert>}
          {error && <Alert type="error">{error}</Alert>}
        </div>

        {orders === null && !error && <div className="text-shop-600"><Spinner /></div>}

        {orders && orders.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <div className="text-4xl">📦</div>
            <p className="mt-2 font-semibold">No orders yet</p>
            <Link to="/shop" className="mt-4 inline-block rounded-lg bg-shop-600 px-4 py-2 text-sm font-semibold text-white hover:bg-shop-700">Start shopping</Link>
          </div>
        )}

        <div className="space-y-4">
          {orders?.map((o) => {
            const open = o.status !== 'cancelled' && o.status !== 'collected'
            const store = o.pickup_hubs?.store_name || 'Pickup store'
            const farmerName = o.farmers?.full_name || 'the farmer'
            return (
              <article key={o.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">Order #{o.id.slice(0, 8).toUpperCase()}</p>
                    <p className="text-xs text-slate-500">Placed {formatDateTime(o.created_at)} · from {farmerName}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusBadgeClass(o.status)}`}>{statusLabel(o.status)}</span>
                </div>

                <ul className="mt-3 divide-y divide-slate-100 text-sm">
                  {o.order_items.map((i) => (
                    <li key={i.id} className="flex justify-between py-1.5">
                      <span>{i.crop_name} · {Number(i.qty_kg)} kg × {formatINR(i.unit_price)}</span>
                      <span className="font-medium">{formatINR(i.line_total)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex justify-between border-t border-slate-100 pt-2 text-sm">
                  <span className="text-slate-500">
                    {o.payment_status === 'paid' ? 'Paid (demo payment)' : o.payment_status === 'refunded' ? 'Refunded (demo)' : o.payment_status}
                  </span>
                  <span className="font-bold">{formatINR(o.total_amount)}</span>
                </div>

                <div className="mt-4"><OrderTracker status={o.status} /></div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <p className="text-slate-600">
                    Pickup: <b>{store}</b><br />
                    <span className="text-xs text-slate-500">Store delivery date: {formatDate(o.delivery_date)}</span>
                  </p>
                  {open && (
                    <div className="rounded-lg bg-shop-50 px-4 py-2 text-center">
                      <p className="text-xs text-shop-700">Pickup code</p>
                      <p className="text-xl font-extrabold tracking-widest text-shop-700">{o.pickup_code}</p>
                    </div>
                  )}
                </div>

                {(o.status === 'placed' || o.status === 'confirmed') && (
                  <button onClick={() => handleCancel(o)} disabled={busyId === o.id}
                    className="mt-3 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60">
                    Cancel order
                  </button>
                )}

                {o.status === 'collected' && (
                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                    <p className="text-sm font-semibold">How was it? Rate {farmerName}</p>
                    {o.order_items.map((i) => (
                      <ReviewBox key={i.id} item={i} farmerName={farmerName} review={reviews[i.id]} onDone={load} />
                    ))}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </main>
    </div>
  )
}
