// Store opening hours helpers. Times from the database look like "09:00:00".

export function formatTime(t) {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`
}

function toMinutes(t) {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

// Current time in India, as minutes since midnight
function nowMinutesIST() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date())
  const h = Number(parts.find((p) => p.type === 'hour').value) % 24
  const m = Number(parts.find((p) => p.type === 'minute').value)
  return h * 60 + m
}

export function openStatus(opensAt, closesAt) {
  if (!opensAt || !closesAt) return { open: false, text: 'Hours not set' }
  const now = nowMinutesIST()
  const open = now >= toMinutes(opensAt) && now < toMinutes(closesAt)
  return open
    ? { open: true, text: `Open now · closes ${formatTime(closesAt)}` }
    : { open: false, text: `Closed · opens ${formatTime(opensAt)}` }
}
