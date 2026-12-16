// The 8-stage order progress bar.
import { STAGES, statusRank } from '../../lib/orderStatus'

export default function OrderTracker({ status }) {
  if (status === 'cancelled') {
    return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Order cancelled. Payment refunded (demo).</p>
  }
  const rank = statusRank(status)
  return (
    <ol className="flex gap-1 overflow-x-auto pb-1">
      {STAGES.map((s, i) => {
        const done = i + 1 <= rank
        return (
          <li key={s.key} className="flex min-w-[76px] flex-1 flex-col items-center text-center text-[11px]">
            <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${done ? 'bg-green-600 text-white' : 'bg-slate-200 text-slate-500'}`}>
              {done ? '✓' : i + 1}
            </span>
            <span className={`mt-1 ${done ? 'font-medium text-slate-800' : 'text-slate-400'}`}>{s.label}</span>
          </li>
        )
      })}
    </ol>
  )
}
