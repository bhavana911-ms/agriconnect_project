// Shared page frame for login + the three registration forms.
import { Link } from 'react-router-dom'
import BrandLogo from './BrandLogo'
import { THEMES } from '../../lib/themes'

export default function AuthLayout({ theme = 'farmer', title, subtitle, children }) {
  const t = THEMES[theme]
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <BrandLogo />
          <Link to="/" className="text-sm text-slate-500 hover:text-slate-800">← Back to home</Link>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className={`mb-6 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium ${t.soft}`}>
            <span>{t.emoji}</span> {t.label}
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </div>
  )
}
