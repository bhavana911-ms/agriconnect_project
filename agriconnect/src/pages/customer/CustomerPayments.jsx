// Customer: demo payment receipts.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import CustomerHeader from '../../components/market/CustomerHeader'
import Alert from '../../components/common/Alert'
import { Spinner } from '../../components/common/Spinner'
import { useAuth } from '../../context/useAuth'
import { fetchMyPayments } from '../../services/paymentService'
import { METHOD_LABEL, PAYMENT_STATUS } from '../../lib/payments'
import { formatDateTime, formatINR } from '../../lib/format'

export default function CustomerPayments() {
  const { account } = useAuth()
  const [payments, setPayments] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    fetchMyPayments()
      .then((p) => !cancelled && setPayments(p))
      .catch((e) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="min-h-screen bg-slate-50">
      <CustomerHeader name={account.profile.full_name} />
      <main className="mx-auto max-w-3xl px-4 py-6">
        <Link to="/shop" className="text-sm text-slate-500 hover:text-slate-800">← Back to shop</Link>
        <h1 className="mb-1 mt-2 text-2xl font-bold text-slate-900">My payments</h1>
        <p className="mb-4 text-sm text-slate-500">
          These are demonstration payments. No real money was charged and no card or bank details were collected.
        </p>

        {error && <Alert type="error">{error}</Alert>}
        {!payments && !error && <div className="text-shop-600"><Spinner /></div>}
        {payments && payments.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No payments yet.</p>
        )}

        <div className="space-y-3">
          {payments?.map((p) => {
            const st = PAYMENT_STATUS[p.status]
            return (
              <article key={p.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-semibold">{p.reference}</p>
                    <p className="text-xs text-slate-500">{formatDateTime(p.created_at)} · {METHOD_LABEL[p.method]} · DEMO</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold">{formatINR(p.amount)}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.text}</span>
                  </div>
                </div>
                {p.orders && (
                  <p className="mt-2 text-sm text-slate-600">
                    Order #{p.orders.id.slice(0, 8).toUpperCase()} from {p.orders.farmers?.full_name} →{' '}
                    {p.orders.pickup_hubs?.store_name}:{' '}
                    {p.orders.order_items.map((i) => `${Number(i.qty_kg)} kg ${i.crop_name}`).join(', ')}
                  </p>
                )}
              </article>
            )
          })}
        </div>
      </main>
    </div>
  )
}
