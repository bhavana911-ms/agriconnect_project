import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="text-5xl">🥕</div>
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="text-slate-500">That page does not exist.</p>
      <Link to="/" className="font-semibold text-farm-700 hover:underline">Go to home</Link>
    </div>
  )
}
