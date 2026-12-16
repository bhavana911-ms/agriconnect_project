import { supabase } from '../lib/supabaseClient'

// One database transaction does it all (see place_order in 03_functions.sql):
// checks stock, creates the orders, reduces inventory, records the simulated payment + 90/10 split,
// and notifies each farmer. If anything fails, nothing is saved.
export async function placeOrder({ hubId, items, paymentMethod, deliveryDate }) {
  const { data, error } = await supabase.rpc('place_order', {
    p_hub_id: hubId,
    p_items: items.map((i) => ({ crop_id: i.cropId, qty_kg: i.qty })),
    p_payment_method: paymentMethod,
    p_delivery_date: deliveryDate,
  })
  if (error) throw new Error(error.message)
  return data
}

export async function cancelOrder(orderId) {
  const { error } = await supabase.rpc('cancel_order', { p_order_id: orderId })
  if (error) throw new Error(error.message)
}

const ORDER_FIELDS =
  '*, order_items(id, crop_name, qty_kg, unit_price, line_total), farmers(full_name), pickup_hubs(store_name, address)'

// RLS makes this return ONLY the logged-in customer's own orders.
export async function fetchMyOrders(customerId) {
  const { data, error } = await supabase
    .from('orders').select(ORDER_FIELDS).eq('customer_id', customerId)
    .order('created_at', { ascending: false })
  if (error) throw new Error('Could not load your orders: ' + error.message)
  return data
}

export async function fetchFarmerOrders(farmerId) {
  const { data, error } = await supabase
    .from('orders').select(ORDER_FIELDS).eq('farmer_id', farmerId)
    .order('created_at', { ascending: false })
  if (error) throw new Error('Could not load orders: ' + error.message)
  return data
}

// ---------- status flow (each call is checked by the database: right person, right next step) ----------
export async function updateOrderStatus(orderId, newStatus) {
  const { error } = await supabase.rpc('update_order_status', { p_order_id: orderId, p_new_status: newStatus })
  if (error) throw new Error(error.message)
}

// Moves ALL of your matching orders for one store + date to the next step. Returns how many changed.
export async function updateBatchStatus({ hubId, date, status, farmerId = null }) {
  const { data, error } = await supabase.rpc('update_batch_status', {
    p_hub_id: hubId, p_delivery_date: date, p_new_status: status, p_farmer_id: farmerId,
  })
  if (error) throw new Error(error.message)
  return data
}

// The hub hands the goods over. Needs the customer's 6-digit code and can only succeed once.
export async function confirmPickup(orderId, code) {
  const { error } = await supabase.rpc('confirm_pickup', { p_order_id: orderId, p_code: code })
  if (error) throw new Error(error.message)
}

// RLS makes this return only orders for the logged-in hub owner's store.
export async function fetchHubOrders(hubId) {
  const { data, error } = await supabase
    .from('orders').select(ORDER_FIELDS).eq('hub_id', hubId)
    .order('created_at', { ascending: false })
  if (error) throw new Error('Could not load store orders: ' + error.message)
  return data
}

export async function fetchOrdersForDate(farmerId, date) {
  const { data, error } = await supabase
    .from('orders').select('id, hub_id, status')
    .eq('farmer_id', farmerId).eq('delivery_date', date)
    .eq('payment_status', 'paid').neq('status', 'cancelled')
  if (error) throw new Error('Could not load orders: ' + error.message)
  return data
}

export async function fetchHubStats() {
  const { data, error } = await supabase.rpc('hub_dashboard_stats')
  if (error) throw new Error('Could not load store statistics: ' + error.message)
  return data
}
