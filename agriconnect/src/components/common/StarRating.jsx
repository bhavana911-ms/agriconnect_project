export default function StarRating({ rating, count }) {
  if (!count) return <span className="text-xs text-slate-400">New seller · no reviews yet</span>
  const filled = Math.round(Number(rating))
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <span aria-label={`${Number(rating).toFixed(1)} out of 5 stars`} className="text-amber-500">
        {'★'.repeat(filled)}
        <span className="text-slate-300">{'★'.repeat(5 - filled)}</span>
      </span>
      <span className="font-medium text-slate-700">{Number(rating).toFixed(1)}</span>
      <span className="text-slate-400">({count})</span>
    </span>
  )
}
