// Wraps all customer pages so they share one cart.
import { Outlet } from 'react-router-dom'
import { CartProvider } from '../context/CartProvider'

export default function CustomerArea() {
  return (
    <CartProvider>
      <Outlet />
    </CartProvider>
  )
}
