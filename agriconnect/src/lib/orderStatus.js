// The 8 order stages, in order. (Must match the database.)
export const STAGES = [
  { key: 'placed', label: 'Order Placed' },
  { key: 'confirmed', label: 'Order Confirmed' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready_for_dispatch', label: 'Ready for Dispatch' },
  { key: 'dispatched', label: 'Dispatched' },
  { key: 'received_at_hub', label: 'Received at Hub' },
  { key: 'ready_for_pickup', label: 'Ready for Pickup' },
  { key: 'collected', label: 'Collected by Customer' },
]

// What each side may do next (the database enforces this too: no skipping, no wrong person).
export const FARMER_ACTIONS = {
  placed: { next: 'confirmed', label: 'Confirm order' },
  confirmed: { next: 'preparing', label: 'Start preparing' },
  preparing: { next: 'ready_for_dispatch', label: 'Ready for dispatch' },
  ready_for_dispatch: { next: 'dispatched', label: 'Mark dispatched' },
}

export const HUB_ACTIONS = {
  dispatched: { next: 'received_at_hub', label: 'Mark received at store' },
  received_at_hub: { next: 'ready_for_pickup', label: 'Mark ready for pickup' },
}

export function statusRank(status) {
  return STAGES.findIndex((s) => s.key === status) + 1 // 0 if unknown/cancelled
}

export function statusLabel(status) {
  if (status === 'cancelled') return 'Cancelled'
  return STAGES.find((s) => s.key === status)?.label || status
}

export function statusBadgeClass(status) {
  if (status === 'cancelled') return 'bg-red-100 text-red-700'
  if (status === 'collected') return 'bg-green-100 text-green-800'
  if (status === 'ready_for_pickup') return 'bg-sky2-100 text-sky2-700'
  return 'bg-amber-100 text-amber-800'
}
