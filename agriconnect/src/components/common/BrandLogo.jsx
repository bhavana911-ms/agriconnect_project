import { Link } from 'react-router-dom'

export default function BrandLogo({ light = false }) {
  return (
    <Link to="/" className="inline-flex items-center gap-2 font-bold">
      <span className="text-2xl">🌾</span>
      <span className={`text-xl ${light ? 'text-white' : 'text-farm-700'}`}>AgriConnect</span>
    </Link>
  )
}
