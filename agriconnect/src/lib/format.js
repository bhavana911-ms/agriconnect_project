export function formatINR(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

export function formatKg(n) {
  return `${Number(n)} kg`
}

export function formatKm(n) {
  if (n == null) return ''
  return n < 10 ? n.toFixed(1) : String(Math.round(n))
}

export function formatDate(d) {
  if (!d) return ''
  return new Date(d + (d.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

export function formatDateTime(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
  })
}

export function timeAgo(iso) {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  return formatDateTime(iso)
}

// Today's date in India as YYYY-MM-DD
export function todayIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
}

// YYYY-MM-DD plus n days (pure date arithmetic)
export function addDays(dateStr, n) {
  return new Date(Date.parse(dateStr + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10)
}

export function stockStatus(crop) {
  if (!crop.is_active) return { label: 'Hidden', cls: 'bg-slate-100 text-slate-600' }
  if (Number(crop.available_qty) <= 0) return { label: 'Sold out', cls: 'bg-red-100 text-red-700' }
  if (Number(crop.available_qty) <= 10) return { label: 'Low stock', cls: 'bg-amber-100 text-amber-800' }
  return { label: 'In stock', cls: 'bg-green-100 text-green-800' }
}
