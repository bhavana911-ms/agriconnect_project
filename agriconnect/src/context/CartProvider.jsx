// The shopping cart. It is only temporary UI data (never the source of truth for stock or prices):
// the database re-checks everything when the order is placed. We keep it in localStorage so a
// page refresh does not empty the cart.
import { useCallback, useMemo, useState } from 'react'
import { useAuth } from './useAuth'
import { CartContext } from './cartContextObject'

const keyFor = (userId) => `agriconnect_cart_${userId}`
const round2 = (n) => Math.round(n * 100) / 100

function loadCart(userId) {
  try {
    const raw = localStorage.getItem(keyFor(userId))
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && Array.isArray(parsed.items)) return { hub: parsed.hub ?? null, items: parsed.items }
    }
  } catch {
    /* ignore a broken saved cart */
  }
  return { hub: null, items: [] }
}

export function CartProvider({ children }) {
  const { user } = useAuth()
  const userId = user.id
  const [cart, setCart] = useState(() => loadCart(userId))

  const persist = useCallback(
    (next) => {
      setCart(next)
      try {
        localStorage.setItem(keyFor(userId), JSON.stringify(next))
      } catch {
        /* storage full or blocked: the cart still works for this visit */
      }
    },
    [userId]
  )

  // crop = a row from marketplace_crops, hub = a row from nearby_hubs
  const addItem = useCallback(
    (crop, hub, qty) => {
      let base = cart
      if (cart.hub && cart.hub.id !== hub.hub_id && cart.items.length > 0) {
        const ok = window.confirm(
          `Your cart has items for ${cart.hub.name}. Empty it and shop for ${hub.store_name} instead?`
        )
        if (!ok) return false
        base = { hub: null, items: [] }
      }
      const max = Number(crop.available_qty)
      const existing = base.items.find((i) => i.cropId === crop.crop_id)
      const line = {
        cropId: crop.crop_id,
        name: crop.crop_name,
        price: Number(crop.price_per_kg),
        image: crop.image_url,
        farmerId: crop.farmer_id,
        farmerName: crop.farmer_name,
        max,
        qty: Math.min(max, round2((existing?.qty || 0) + qty)),
      }
      const items = existing
        ? base.items.map((i) => (i.cropId === line.cropId ? line : i))
        : [...base.items, line]
      persist({ hub: { id: hub.hub_id, name: hub.store_name, address: hub.address }, items })
      return true
    },
    [cart, persist]
  )

  const setQty = useCallback(
    (cropId, qty) => {
      const n = Number(qty)
      if (Number.isNaN(n)) return
      persist({
        ...cart,
        items: cart.items.map((i) =>
          i.cropId === cropId ? { ...i, qty: round2(Math.min(i.max, Math.max(0.5, n))) } : i
        ),
      })
    },
    [cart, persist]
  )

  const removeItem = useCallback(
    (cropId) => {
      const items = cart.items.filter((i) => i.cropId !== cropId)
      persist({ hub: items.length ? cart.hub : null, items })
    },
    [cart, persist]
  )

  const clear = useCallback(() => persist({ hub: null, items: [] }), [persist])

  const value = useMemo(
    () => ({
      hub: cart.hub,
      items: cart.items,
      count: cart.items.length,
      totalKg: round2(cart.items.reduce((s, i) => s + i.qty, 0)),
      subtotal: round2(cart.items.reduce((s, i) => s + i.qty * i.price, 0)),
      addItem, setQty, removeItem, clear,
    }),
    [cart, addItem, setQty, removeItem, clear]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
