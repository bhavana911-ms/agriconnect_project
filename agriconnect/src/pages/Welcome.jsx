import { Link } from 'react-router-dom'
import BrandLogo from '../components/common/BrandLogo'
import { useAuth } from '../context/useAuth'
import { dashboardPath } from '../routes/paths'

const ROLES = [
  { to: '/register/farmer', emoji: '🧑‍🌾', title: 'I am a Farmer',
    text: 'List your crops, set your own price and delivery range, and see exactly how much to deliver each day.',
    cta: 'Register as Farmer', button: 'bg-farm-600 hover:bg-farm-700' },
  { to: '/register/customer', emoji: '🛒', title: 'I am a Customer',
    text: 'Buy fresh produce straight from nearby farms and collect it from a Kirana store close to you.',
    cta: 'Register as Customer', button: 'bg-shop-600 hover:bg-shop-700' },
  { to: '/register/hub', emoji: '🏪', title: 'I run a Kirana Store',
    text: 'Become a pickup hub. Receive farm shipments, hand over orders and earn a handling commission.',
    cta: 'Register as Hub Partner', button: 'bg-hub-600 hover:bg-hub-700' },
]

const STEPS = [
  ['1', 'Farmers list fresh crops', 'Price, quantity and harvest details, straight from the farm.'],
  ['2', 'Neighbours order together', 'Small orders for the same crop and pickup store are combined automatically.'],
  ['3', 'One delivery, local pickup', 'The farmer delivers once to the Kirana store; customers collect with a pickup code.'],
]

export default function Welcome() {
  const { account, loading } = useAuth()

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-slate-100">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <BrandLogo />
          {!loading && account ? (
            <Link to={dashboardPath(account.profile.role)}
              className="rounded-lg bg-farm-600 px-4 py-2 text-sm font-semibold text-white hover:bg-farm-700">
              Go to my dashboard
            </Link>
          ) : (
            <Link to="/login" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">
              Log in
            </Link>
          )}
        </div>
      </header>

      <section className="bg-gradient-to-b from-farm-50 to-white">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center">
          <div className="text-5xl">🌾</div>
          <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-farm-800 sm:text-5xl">AgriConnect</h1>
          <p className="mt-3 text-xl font-medium text-farm-700">Connecting Farmers Directly with Consumers</p>
          <p className="mx-auto mt-4 max-w-2xl text-slate-600">
            AgriConnect is a community group-buying marketplace. Farmers sell directly, neighbours pool their
            orders, and local Kirana stores and apartment points act as pickup hubs, so produce is fresher,
            prices are fairer and every transaction is transparent.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-12">
        <h2 className="mb-6 text-center text-2xl font-bold text-slate-900">Join AgriConnect</h2>
        <div className="grid gap-5 md:grid-cols-3">
          {ROLES.map((r) => (
            <div key={r.to} className="flex flex-col rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="text-4xl">{r.emoji}</div>
              <h3 className="mt-3 text-lg font-semibold">{r.title}</h3>
              <p className="mt-2 flex-1 text-sm text-slate-600">{r.text}</p>
              <Link to={r.to}
                className={`mt-5 rounded-lg px-4 py-2.5 text-center text-sm font-semibold text-white ${r.button}`}>
                {r.cta}
              </Link>
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-slate-500">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-sky2-600 hover:underline">Log in</Link>
        </p>
      </section>

      <section className="border-t border-slate-100 bg-slate-50">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="mb-6 text-center text-2xl font-bold text-slate-900">How it works</h2>
          <div className="grid gap-5 md:grid-cols-3">
            {STEPS.map(([n, title, text]) => (
              <div key={n} className="rounded-xl bg-white p-5 shadow-sm">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-farm-600 text-sm font-bold text-white">{n}</div>
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="py-6 text-center text-xs text-slate-400">
        AgriConnect · Engineering mini-project · Payments in this app are simulated demonstrations.
      </footer>
    </div>
  )
}
