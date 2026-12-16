// Header (with working Logout) + sidebar navigation used by the farmer and hub dashboards.
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { THEMES } from '../../lib/themes'
import NotificationBell from './NotificationBell'

export default function DashboardShell({ theme, name, navItems = [], children }) {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const t = THEMES[theme]

  async function handleLogout() {
    await signOut()
    navigate('/', { replace: true })
  }

  const linkClass = (isActive) =>
    `block whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${
      isActive ? t.activeNav : 'text-slate-600 hover:bg-slate-100'
    }`

  return (
    <div className="min-h-screen bg-slate-50">
      <header className={`${t.header} text-white`}>
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <span className="flex items-center gap-2 text-lg font-bold">🌾 AgriConnect
            <span className="ml-2 rounded-full bg-white/20 px-2 py-0.5 text-xs font-medium">{t.label}</span>
          </span>
          <div className="flex items-center gap-3 text-sm">
            <NotificationBell />
            <span className="hidden sm:inline">Hello, {name}</span>
            <button onClick={handleLogout}
              className="rounded-lg bg-white/15 px-3 py-1.5 font-medium hover:bg-white/25">
              Log out
            </button>
          </div>
        </div>
      </header>

      {navItems.length > 0 && (
        <div className="mx-auto max-w-6xl px-4 pt-3 md:hidden">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end}
                className={({ isActive }) => linkClass(isActive)}>
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-6xl gap-6 p-4 md:p-6">
        {navItems.length > 0 && (
          <nav className="hidden w-52 shrink-0 space-y-1 md:block">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end}
                className={({ isActive }) => linkClass(isActive)}>
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  )
}

export function InfoCard({ title, rows }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-3 font-semibold text-slate-900">{title}</h2>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs uppercase tracking-wide text-slate-400">{label}</dt>
            <dd className="mt-0.5 text-sm text-slate-800">{value || '—'}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function StatCard({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}
