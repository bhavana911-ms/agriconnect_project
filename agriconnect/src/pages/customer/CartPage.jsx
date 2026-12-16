// Cart + checkout. The total shown here is just a preview: the database recalculates prices
// and re-checks stock when the order is placed.
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import CustomerHeader from '../../components/market/CustomerHeader'
import Alert from '../../components/common/Alert'
import { Spinner } from '../../components/common/Spinner'
import { useAuth } from '../../context/useAuth'
import { useCart } from '../../context/useCart'
import { placeOrder } from '../../services/orderService'
import { fetchPaymentsForOrders } from '../../services/paymentService'
import { METHOD_LABEL } from '../../lib/payments'
import { addDays, formatDate, formatINR, todayIST } from '../../lib/format'

const METHODS = [
  { value: 'upi', label: 'UPI', icon: '📱' },
  { value: 'debit_card', label: 'Debit card', icon: '💳' },
  { value: 'credit_card', label: 'Credit card', icon: '💳' },
]

export default function CartPage() {
  const { account } = useAuth()
  const cart = useCart()
  const dates = useMemo(() => Array.from({ length: 8 }, (_, i) => addDays(todayIST(), i)), [])
  const [date, setDate] = useState(dates[1]) // tomorrow
  const [method, setMethod] = useState('upi')
  const [placing, setPlacing] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)
  const [confirming, setConfirming] = useState(false)

  const farmerCount = new Set(cart.items.map((i) => i.farmerId)).size

  async function handlePlace() {
    setPlacing(true)
    setError('')
    try {
      await new Promise((resolve) => setTimeout(resolve, 1200)) // demo gateway "processing" pause
      const result = await placeOrder({
        hubId: cart.hub.id, items: cart.items, paymentMethod: method, deliveryDate: date,
      })
      const hub = cart.hub
      const payments = await fetchPaymentsForOrders(result.order_ids).catch(() => [])
      cart.clear()
      setDone({ ...result, hub, payments })
    } catch (err) {
      setError(err.message)
    } finally {
      setPlacing(false)
      setConfirming(false)
    }
  }

  // ---------- success screen ----------
  if (done) {
    return (
      <div className="min-h-screen bg-slate-50">
        <CustomerHeader name={account.profile.full_name} />
        <main className="mx-auto max-w-xl px-4 py-10">
          <div className="rounded-2xl border border-green-200 bg-white p-6 text-center shadow-sm">
            <div className="text-5xl">✅</div>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">Order placed!</h1>
            <p className="mt-1 text-sm text-slate-500">
              Demo payment of <b>{formatINR(done.total_amount)}</b> recorded. No real money was moved.
            </p>
            {done.payments?.length > 0 && (
              <p className="mt-1 text-xs text-slate-500">
                {METHOD_LABEL[done.payments[0].method]} · receipt{done.payments.length > 1 ? 's' : ''}:{' '}
                <span className="font-mono">{done.payments.map((p) => p.reference).join(', ')}</span>
              </p>
            )}
            <div className="mt-5 rounded-xl bg-shop-50 p-4">
              <p className="text-xs uppercase tracking-wide text-shop-700">Your pickup code</p>
              <p className="mt-1 text-4xl font-extrabold tracking-widest text-shop-700">{done.pickup_code}</p>
              <p className="mt-2 text-sm text-slate-600">Show this code at {done.hub.name} when your order is ready.</p>
            </div>
            <p className="mt-4 text-sm text-slate-600">
              Pickup store: <b>{done.hub.name}</b><br />{done.hub.address}<br />
              Expected delivery to the store: <b>{formatDate(done.delivery_date)}</b>
            </p>
            {done.order_ids.length > 1 && (
              <p className="mt-2 text-xs text-slate-500">
                Your items come from {done.order_ids.length} farmers, so they appear as {done.order_ids.length} orders with the same pickup code.
              </p>
            )}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/shop/orders" className="rounded-lg bg-shop-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-shop-700">Track my orders</Link>
              <Link to="/shop" className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium hover:bg-slate-50">Continue shopping</Link>
            </div>
          </div>
        </main>
      </div>
    )
  }

  // ---------- empty cart ----------
  if (cart.items.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50">
        <CustomerHeader name={account.profile.full_name} />
        <main className="mx-auto max-w-xl px-4 py-16 text-center">
          <div className="text-6xl">🛒</div>
          <h1 className="mt-3 text-xl font-bold">Your cart is empty</h1>
          <p className="mt-1 text-sm text-slate-500">Pick a pickup store and add some fresh crops.</p>
          <Link to="/shop" className="mt-5 inline-block rounded-lg bg-shop-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-shop-700">Browse crops</Link>
        </main>
      </div>
    )
  }

  // ---------- cart ----------
  return (
    <div className="min-h-screen bg-slate-50">
      <CustomerHeader name={account.profile.full_name} />
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Link to="/shop" className="text-sm text-slate-500 hover:text-slate-800">← Continue shopping</Link>
        <h1 className="mb-4 mt-2 text-2xl font-bold text-slate-900">Your cart</h1>

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="space-y-3 lg:col-span-2">
            {cart.items.map((i) => (
              <article key={i.cropId} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                  {i.image ? <img src={i.image} alt={i.name} className="h-full w-full object-cover" />
                    : <div className="flex h-full items-center justify-center text-3xl">🥬</div>}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-semibold">{i.name}</h2>
                  <p className="text-xs text-slate-500">by {i.farmerName} · {formatINR(i.price)}/kg</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button onClick={() => cart.setQty(i.cropId, i.qty - 1)} aria-label="Decrease"
                      className="h-8 w-8 rounded-lg border border-slate-300 text-lg hover:bg-slate-50">−</button>
                    <input type="number" min="0.5" max={i.max} step="0.5" value={i.qty}
                      onChange={(e) => cart.setQty(i.cropId, e.target.value)}
                      className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-center text-sm" aria-label={`Kilograms of ${i.name}`} />
                    <button onClick={() => cart.setQty(i.cropId, i.qty + 1)} aria-label="Increase"
                      className="h-8 w-8 rounded-lg border border-slate-300 text-lg hover:bg-slate-50">+</button>
                    <span className="text-xs text-slate-400">kg (max {i.max})</span>
                    <button onClick={() => cart.removeItem(i.cropId)} className="ml-auto text-xs font-medium text-red-600 hover:underline">Remove</button>
                  </div>
                </div>
                <p className="shrink-0 font-semibold">{formatINR(i.qty * i.price)}</p>
              </article>
            ))}
          </section>

          <aside className="space-y-4 lg:col-span-1">
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-semibold">Pickup store</h2>
              <p className="mt-1 text-sm font-medium">{cart.hub.name}</p>
              <p className="text-xs text-slate-500">{cart.hub.address}</p>
              <label className="mt-3 block text-sm">
                <span className="block text-xs text-slate-500">Delivery to the store on</span>
                <select value={date} onChange={(e) => setDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  {dates.map((d, i) => (
                    <option key={d} value={d}>{i === 0 ? 'Today · ' : i === 1 ? 'Tomorrow · ' : ''}{formatDate(d)}</option>
                  ))}
                </select>
              </label>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-semibold">Payment (demo)</h2>
              <div className="mt-2 space-y-2">
                {METHODS.map((m) => (
                  <label key={m.value}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm ${method === m.value ? 'border-shop-600 bg-shop-50' : 'border-slate-200'}`}>
                    <input type="radio" name="method" value={m.value} checked={method === m.value}
                      onChange={() => setMethod(m.value)} />
                    <span>{m.icon} {m.label}</span>
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                This is a demonstration. No card or bank details are collected and no real money is charged.
              </p>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex justify-between text-sm"><span>Items</span><span>{cart.items.length} ({cart.totalKg} kg)</span></div>
              <div className="mt-2 flex justify-between text-lg font-bold"><span>Total</span><span>{formatINR(cart.subtotal)}</span></div>
              {farmerCount > 1 && (
                <p className="mt-2 text-xs text-slate-500">Items from {farmerCount} farmers become {farmerCount} orders sharing one pickup code.</p>
              )}
              {error && <div className="mt-3"><Alert type="error">{error}</Alert></div>}
              <button onClick={() => setConfirming(true)} disabled={placing}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-shop-600 px-4 py-3 text-sm font-semibold text-white hover:bg-shop-700 disabled:opacity-60">
                {placing && <Spinner small />} Place order · {formatINR(cart.subtotal)} (demo payment)
              </button>
            </section>
          </aside>
        </div>

        {confirming && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
              <div className="text-4xl">{placing ? '⏳' : '💳'}</div>
              <h2 className="mt-2 text-lg font-bold">{placing ? 'Processing demo payment…' : 'Demo payment'}</h2>
              <p className="mt-1 text-2xl font-extrabold text-shop-700">{formatINR(cart.subtotal)}</p>
              <p className="text-sm text-slate-600">via {METHOD_LABEL[method]}</p>
              <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                This is a simulated gateway. No real money is charged and no card, UPI or bank details are used.
              </p>
              {!placing && (
                <div className="mt-4 flex gap-3">
                  <button onClick={() => setConfirming(false)}
                    className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-50">Cancel</button>
                  <button onClick={handlePlace}
                    className="flex-1 rounded-lg bg-shop-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-shop-700">Pay (demo)</button>
                </div>
              )}
              {placing && <div className="mt-4 flex justify-center text-shop-600"><Spinner /></div>}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
