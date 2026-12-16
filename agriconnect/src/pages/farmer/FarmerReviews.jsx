// Customer reviews of this farmer. The average is calculated by the database from real reviews.
import { useCallback, useEffect, useState } from 'react'
import DashboardShell from '../../components/common/DashboardShell'
import Alert from '../../components/common/Alert'
import StarRating from '../../components/common/StarRating'
import { Spinner } from '../../components/common/Spinner'
import { useAuth } from '../../context/useAuth'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import { fetchFarmerRating, fetchFarmerReviews } from '../../services/reviewService'
import { FARMER_NAV } from '../../lib/navItems'
import { formatDate } from '../../lib/format'

export default function FarmerReviews() {
  const { account, user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const [rating, reviews] = await Promise.all([fetchFarmerRating(user.id), fetchFarmerReviews(user.id)])
      setData({ rating, reviews })
    } catch (err) {
      setError(err.message)
    }
  }, [user.id])

  useEffect(() => {
    load()
  }, [load])

  useRealtimeTable({
    channel: `farmer-reviews-${user.id}`,
    table: 'reviews',
    filter: `farmer_id=eq.${user.id}`,
    onEvent: load,
  })

  const counts = [5, 4, 3, 2, 1].map((n) => ({ n, c: data ? data.reviews.filter((r) => r.rating === n).length : 0 }))

  return (
    <DashboardShell theme="farmer" name={account.profile.full_name} navItems={FARMER_NAV}>
      <h1 className="mb-4 text-2xl font-bold text-slate-900">Reviews and ratings</h1>
      {error && <Alert type="error">{error}</Alert>}
      {!data && !error && <div className="text-farm-600"><Spinner /></div>}

      {data && (
        <>
          <section className="mb-6 grid gap-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2">
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-400">Your average rating</p>
              {data.rating.rating_count > 0 ? (
                <>
                  <p className="mt-1 text-5xl font-extrabold text-slate-900">{Number(data.rating.avg_rating).toFixed(1)}<span className="text-xl text-slate-400"> / 5</span></p>
                  <div className="mt-1"><StarRating rating={data.rating.avg_rating} count={data.rating.rating_count} /></div>
                </>
              ) : (
                <p className="mt-2 text-sm text-slate-500">No reviews yet. Customers can rate you after they collect an order.</p>
              )}
            </div>
            <ul className="space-y-1.5 text-sm">
              {counts.map(({ n, c }) => (
                <li key={n} className="flex items-center gap-2">
                  <span className="w-8 text-slate-500">{n} ★</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <span className="block h-full bg-amber-500"
                      style={{ width: data.reviews.length ? `${(c / data.reviews.length) * 100}%` : '0%' }} />
                  </span>
                  <span className="w-6 text-right text-slate-500">{c}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="space-y-3">
            {data.reviews.map((r) => (
              <article key={r.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{r.customer_name}</p>
                  <p className="text-amber-500">{'★'.repeat(r.rating)}<span className="text-slate-300">{'★'.repeat(5 - r.rating)}</span></p>
                </div>
                <p className="text-xs text-slate-500">Bought {r.crop_name} · {formatDate(r.purchase_date)} · Verified purchase</p>
                {r.comment && <p className="mt-2 text-sm text-slate-700">{r.comment}</p>}
              </article>
            ))}
          </div>
        </>
      )}
    </DashboardShell>
  )
}
