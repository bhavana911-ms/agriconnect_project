// Hub: commission (10%, simulated) and shipment records.
import { useCallback, useEffect, useState } from 'react'
import DashboardShell, { StatCard } from '../../components/common/DashboardShell'
import Alert from '../../components/common/Alert'
import { Spinner } from '../../components/common/Spinner'
import { useAuth } from '../../context/useAuth'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import { fetchDispatchRecords, fetchHubSettlements } from '../../services/paymentService'
import { HUB_NAV } from '../../lib/navItems'
import { SETTLEMENT_STATUS } from '../../lib/payments'
import { formatDate, formatDateTime, formatINR } from '../../lib/format'

export default function HubRecords() {
  const { account } = useAuth()
  const hub = account.roleData
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const [settlements, dispatches] = await Promise.all([
        fetchHubSettlements(hub.id), fetchDispatchRecords('hub_id', hub.id),
      ])
      setData({ settlements, dispatches })
    } catch (err) {
      setError(err.message)
    }
  }, [hub.id])

  useEffect(() => {
    load()
  }, [load])

  useRealtimeTable({ channel: `hub-records-${hub.id}`, table: 'orders', filter: `hub_id=eq.${hub.id}`, onEvent: load })

  const sum = (status) =>
    (data?.settlements || []).filter((s) => s.status === status).reduce((t, s) => t + Number(s.hub_commission), 0)

  return (
    <DashboardShell theme="hub" name={account.profile.full_name} navItems={HUB_NAV}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-slate-900">Shipments and commission</h1>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">Simulated: no real money moves</span>
      </div>
      {error && <Alert type="error">{error}</Alert>}
      {!data && !error && <div className="text-hub-600"><Spinner /></div>}

      {data && (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatCard label="Commission earned" value={formatINR(sum('settled'))} hint="Orders collected by customers" />
            <StatCard label="Commission pending" value={formatINR(sum('pending'))} hint="Not collected yet" />
            <StatCard label="Commission rate" value="10%" hint="Handling commission per order" />
          </div>

          <section className="mb-8">
            <h2 className="mb-3 font-semibold text-slate-900">Commission records</h2>
            {data.settlements.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No orders for your store yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
                {data.settlements.map((s) => {
                  const st = SETTLEMENT_STATUS[s.status]
                  return (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                      <span>
                        <b>{s.orders?.customer_name}</b>
                        <span className="block text-xs text-slate-500">
                          {s.orders && formatDateTime(s.orders.created_at)} · from {s.orders?.farmers?.full_name} · order {formatINR(s.gross_amount)}
                        </span>
                      </span>
                      <span className="text-right">
                        <b className="block text-hub-700">{formatINR(s.hub_commission)}</b>
                        <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.text}</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section>
            <h2 className="mb-3 font-semibold text-slate-900">Shipment records</h2>
            {data.dispatches.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                A record appears when a farmer dispatches orders to your store.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
                {data.dispatches.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span>
                      <b>🚜 {d.farmers?.full_name}</b>
                      <span className="block text-xs text-slate-500">
                        Delivery date {formatDate(d.delivery_date)} · dispatched {d.dispatched_at && formatDateTime(d.dispatched_at)}
                        {d.received_at && ` · received ${formatDateTime(d.received_at)}`}
                      </span>
                    </span>
                    <span className="text-right">
                      <b className="block">{Number(d.total_kg)} kg</b>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${d.status === 'received' ? 'bg-green-100 text-green-800' : 'bg-sky2-100 text-sky2-700'}`}>
                        {d.status === 'received' ? 'Received' : 'On its way'}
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
