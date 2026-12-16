// Farmer overview: live statistics from the database, settlements (simulated) and profile.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import DashboardShell, { InfoCard, StatCard } from '../../components/common/DashboardShell'
import Alert from '../../components/common/Alert'
import { Spinner } from '../../components/common/Spinner'
import { useAuth } from '../../context/useAuth'
import { fetchFarmerStats } from '../../services/cropService'
import { fetchFarmerRating, fetchMySettlements } from '../../services/reviewService'
import { FARMER_NAV } from '../../lib/navItems'
import { formatDateTime, formatINR } from '../../lib/format'

const SETTLEMENT_TEXT = {
  pending: { text: 'Pending: released when the customer collects', cls: 'bg-amber-100 text-amber-800' },
  settled: { text: 'Settled (demo)', cls: 'bg-green-100 text-green-800' },
  cancelled: { text: 'Cancelled', cls: 'bg-red-100 text-red-700' },
}

export default function FarmerDashboard() {
  const { account, user } = useAuth()
  const { profile, roleData: farm } = account
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchFarmerStats(), fetchFarmerRating(user.id), fetchMySettlements(user.id)])
      .then(([stats, rating, settlements]) => !cancelled && setData({ stats, rating, settlements }))
      .catch((e) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [user.id])

  const stats = data?.stats

  return (
    <DashboardShell theme="farmer" name={profile.full_name} navItems={FARMER_NAV}>
      <h1 className="mb-4 text-2xl font-bold text-slate-900">Farmer overview</h1>

      {error && <div className="mb-4"><Alert type="error">{error}</Alert></div>}
      {!data && !error && <div className="mb-4 text-farm-600"><Spinner /></div>}

      {stats && (
        <>
          {stats.total_listings === 0 && (
            <div className="mb-4 rounded-xl border border-farm-200 bg-farm-50 p-4 text-sm text-farm-800">
              You have not listed any crops yet.{' '}
              <Link to="/farmer/crops/new" className="font-semibold underline">Add your first crop</Link> so customers can find it.
            </div>
          )}
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Crop listings" value={stats.total_listings} />
            <StatCard label="Available stock" value={`${Number(stats.available_stock_kg)} kg`} hint="Active listings" />
            <StatCard label="Kg ordered" value={`${Number(stats.total_kg_ordered)} kg`} />
            <StatCard label="Customers" value={stats.total_customers} />
            <StatCard label="Pending orders" value={stats.pending_orders} />
            <StatCard label="Completed deliveries" value={stats.completed_deliveries} />
            <StatCard label="Total order value" value={formatINR(stats.total_order_value)} />
            <StatCard label="Estimated earnings" value={formatINR(stats.estimated_earnings)} hint="Your 90% share" />
          </div>

          <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900">Recent payments and settlements</h2>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">Simulated: no real money moves</span>
            </div>
            {data.settlements.length === 0 ? (
              <p className="text-sm text-slate-500">No payments yet. They appear here when customers order.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {data.settlements.map((s) => {
                  const st = SETTLEMENT_TEXT[s.status]
                  return (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span>
                        <b>{s.orders?.customer_name}</b>
                        <span className="block text-xs text-slate-500">{s.orders && formatDateTime(s.orders.created_at)} · order value {formatINR(s.gross_amount)}</span>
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
            <p className="mt-3 text-xs text-slate-400">You receive 90% of each order. The Kirana store keeps a 10% handling commission.</p>
          </section>
        </>
      )}

      <InfoCard title="Your profile" rows={[
        ['Name', profile.full_name],
        ['Contact number (shown to customers)', farm.contact_phone || profile.phone],
        ['Email', user.email],
        ['Farm location', farm.farm_address],
        ['Delivery radius', `${farm.max_delivery_km} km`],
        ['Rating', data?.rating.rating_count > 0 ? `${data.rating.avg_rating} / 5 (${data.rating.rating_count} reviews)` : 'No reviews yet'],
      ]} />
    </DashboardShell>
  )
}
