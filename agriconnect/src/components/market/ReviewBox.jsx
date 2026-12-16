// Star rating + written review for ONE collected item. Shows the saved review once submitted.
import { useState } from 'react'
import Alert from '../common/Alert'
import { Spinner } from '../common/Spinner'
import { submitReview } from '../../services/reviewService'

export default function ReviewBox({ item, farmerName, review, onDone }) {
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (review) {
    return (
      <div className="rounded-lg bg-slate-50 p-3 text-sm">
        <p className="font-medium">{item.crop_name}</p>
        <p className="text-amber-500">
          {'★'.repeat(review.rating)}<span className="text-slate-300">{'★'.repeat(5 - review.rating)}</span>
        </p>
        {review.comment && <p className="mt-1 text-slate-700">{review.comment}</p>}
        <p className="mt-1 text-xs text-slate-400">Your review of {farmerName}</p>
      </div>
    )
  }

  async function submit(e) {
    e.preventDefault()
    if (rating < 1) {
      setError('Tap a star to choose your rating.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await submitReview(item.id, rating, comment.trim())
      await onDone()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="rounded-lg border border-slate-200 p-3 text-sm">
      <p className="font-medium">Rate {farmerName} for {item.crop_name}</p>
      <div className="mt-1 flex gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} star${n === 1 ? '' : 's'}`}
            onClick={() => setRating(n)} onMouseEnter={() => setHover(n)}
            className={`text-3xl leading-none ${(hover || rating) >= n ? 'text-amber-500' : 'text-slate-300'}`}>
            ★
          </button>
        ))}
      </div>
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} maxLength={1000}
        placeholder="Write a short review (optional)"
        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      {error && <div className="mt-2"><Alert type="error">{error}</Alert></div>}
      <button type="submit" disabled={busy}
        className="mt-2 inline-flex items-center gap-2 rounded-lg bg-shop-600 px-4 py-2 text-sm font-semibold text-white hover:bg-shop-700 disabled:opacity-60">
        {busy && <Spinner small />} Submit review
      </button>
    </form>
  )
}
