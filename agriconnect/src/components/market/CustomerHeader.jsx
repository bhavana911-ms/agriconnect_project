import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { useCart } from '../../context/useCart'
import NotificationBell from '../common/NotificationBell'

// onSearch is optional: pages without a search box simply leave it out.
export default function CustomerHeader({ name, search, onSearch }) {
  const { signOut } = useAuth()
  const { count } = useCart()
  const navigate = useNavigate()

  async function handleLogout() {
    await signOut()
    navigate('/', { replace: true })
  }

  return (
    <header className="sticky top-0 z-30 bg-shop-600 text-white shadow">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
        <Link to="/shop" className="text-lg font-bold">🌾 AgriConnect</Link>
        {onSearch && (
          <div className="order-3 w-full sm:order-none sm:flex-1">
            <input
              type="search"
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search crops by name: tomato, onion, mango…"
              aria-label="Search crops"
              className="w-full rounded-lg px-4 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky2-500"
            />
          </div>
        )}
        <div className="ml-auto flex items-center gap-2 text-sm">
          <Link to="/shop/orders" className="rounded-lg bg-white/15 px-3 py-1.5 font-medium hover:bg-white/25">My orders</Link>
          <Link to="/shop/payments" className="hidden rounded-lg bg-white/15 px-3 py-1.5 font-medium hover:bg-white/25 sm:block">Payments</Link>
          <Link to="/shop/cart" className="relative rounded-lg bg-white/15 px-3 py-1.5 font-medium hover:bg-white/25">
            🛒 Cart
            {count > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-sky2-600 px-1 text-xs font-bold">{count}</span>
            )}
          </Link>
          <NotificationBell />
          <span className="hidden lg:inline">Hi, {name}</span>
          <button onClick={handleLogout} className="rounded-lg bg-white/15 px-3 py-1.5 font-medium hover:bg-white/25">Log out</button>
        </div>
      </div>
    </header>
  )
}
