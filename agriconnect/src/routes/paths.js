export function dashboardPath(role) {
  if (role === 'farmer') return '/farmer'
  if (role === 'hub') return '/hub'
  return '/shop'
}
