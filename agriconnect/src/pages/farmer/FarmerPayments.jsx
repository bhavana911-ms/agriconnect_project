// Farmer: payment settlements (90% share, simulated) and shipment records.
import { useCallback, useEffect, useState } from 'react'
import DashboardShell, { StatCard } from '../../components/common/DashboardShell'
import Alert from '../../components/common/Alert'
import { Spinner } from '../../components/common/Spinner'
import { useAuth } from '../../context/useAuth'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import { fetchDispatchRecords, fetchFarmerSettlements } from '../../services/paymentService'
import { FARMER_NAV } from '../../lib/navItems'
import { SETTLEMENT_STATUS } from '../../lib/payments'
import { formatDate, formatDateTime, formatINR } from '../../lib/format'

export default function FarmerPayments() {
  const { account, user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const [settlements, dispatches] = await Promise.all([
        fetchFarmerSettlements(user.id), fetchDispatchRecords('farmer_id', user.id),
      ])
      setData({ settlements, dispatches })
    } catch (err) {
      setError(err.message)
    }
  }, [user.id])

  useEffect(() => {
    load()
  }, [load])

  useRealtimeTable({ channel: `farmer-pay-${user.id}`, table: 'orders', filter: `farmer_id=eq.${user.id}`, onEvent: load })

  const sum = (status) =>
    (data?.settlements || []).filter((s) => s.status === status).reduce((t, s) => t + Number(s.farmer_share), 0)

  return (
    <DashboardShell theme="farmer" name={account.profile.full_name} navItems={FARMER_NAV}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-slate-900">Payments and shipments</h1>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">Simulated: no real money moves</span>
      </div>
      {error && <Alert type="error">{error}</Alert>}
      {!data && !error && <div className="text-farm-600"><Spinner /></div>}

      {data && (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatCard label="Settled earnings" value={formatINR(sum('settled'))} hint="After customers collected" />
            <StatCard label="Pending earnings" value={formatINR(sum('pending'))} hint="Customer has not collected yet" />
            <StatCard label="Your share per order" value="90%" hint="Store keeps 10% handling commission" />
          </div>

          <section className="mb-8">
            <h2 className="mb-3 font-semibold text-slate-900">Settlement records</h2>
            {data.settlements.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No payments yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
                {data.settlements.map((s) => {
                  const st = SETTLEMENT_STATUS[s.status]
                  return (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                      <span>
                        <b>{s.orders?.customer_name}</b>
                        <span className="block text-xs text-slate-500">
                          {s.orders && formatDateTime(s.orders.created_at)} · via {s.orders?.pickup_hubs?.store_name} · order {formatINR(s.gross_amount)} · store commission {formatINR(s.hub_commission)}
                        </span>
                      </span>
                      <span className="text-right">
                        <b className="block text-farm-700">{formatINR(s.farmer_share)}</b>
                        <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.text}</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section>
            <h2 className="mb-3 font-semibold text-slate-900">Shipments to stores</h2>
            {data.dispatches.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                A record appears here when you mark orders as dispatched.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
                {data.dispatches.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span>
                      <b>🏪 {d.pickup_hubs?.store_name}</b>
                      <span className="block text-xs text-slate-500">
                        Delivery date {formatDate(d.delivery_date)} · dispatched {d.dispatched_at && formatDateTime(d.dispatched_at)}
                        {d.received_at && ` · received ${formatDateTime(d.received_at)}`}
                      </span>
                    </span>
                    <span className="text-right">
                      <b className="block">{Number(d.total_kg)} kg</b>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${d.status === 'received' ? 'bg-green-100 text-green-800' : 'bg-sky2-100 text-sky2-700'}`}>
                        {d.status === 'received' ? 'Received at store' : 'On its way'}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </DashboardShell>
  )
}
