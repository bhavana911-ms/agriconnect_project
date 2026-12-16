// Form validation helpers. The database ALSO enforces rules; this gives friendly messages first.

export function normalizePhone(phone) {
  return phone.replace(/[\s-]/g, '')
}

export function isValidIndianMobile(phone) {
  return /^(\+?91)?[6-9]\d{9}$/.test(normalizePhone(phone))
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
}

// Fields shared by all three registration forms
export function validateAccount(v) {
  const e = {}
  const name = v.fullName.trim()
  if (name.length < 2) e.fullName = 'Enter at least 2 characters.'
  else if (name.length > 100) e.fullName = 'Name is too long (max 100 characters).'
  if (!isValidEmail(v.email)) e.email = 'Enter a valid email address.'
  if (!isValidIndianMobile(v.phone)) e.phone = 'Enter a valid 10-digit Indian mobile number (starts with 6-9).'
  if (v.password.length < 8) e.password = 'Use at least 8 characters.'
  else if (!/[A-Za-z]/.test(v.password) || !/\d/.test(v.password)) e.password = 'Use letters and at least one number.'
  if (v.confirmPassword !== v.password) e.confirmPassword = 'Passwords do not match.'
  return e
}

export function validateLocation(loc, required) {
  if (required && (loc.lat == null || loc.lng == null)) {
    return { location: 'Choose a location: use GPS or search your address, then pick a result.' }
  }
  return {}
}

export function validateRadius(value) {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 1 || n > 500) return { maxKm: 'Enter a distance between 1 and 500 km.' }
  return {}
}

export function validateRequired(value, key, message) {
  return value.trim().length < 2 ? { [key]: message } : {}
}
