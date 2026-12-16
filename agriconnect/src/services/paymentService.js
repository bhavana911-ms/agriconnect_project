// Payment, settlement and dispatch records. ALL payments are simulated (is_simulated is forced true
// in the database). Row Level Security means each person only receives their own records.
import { supabase } from '../lib/supabaseClient'

// Customer: receipts for my orders
export async function fetchMyPayments() {
  const { data, error } = await supabase
    .from('payments')
    .select('*, orders(id, created_at, delivery_date, status, farmers(full_name), pickup_hubs(store_name), order_items(crop_name, qty_kg))')
    .order('created_at', { ascending: false })
  if (error) throw new Error('Could not load your payments: ' + error.message)
  return data
}

export async function fetchPaymentsForOrders(orderIds) {
  const { data, error } = await supabase.from('payments').select('*').in('order_id', orderIds)
  if (error) throw new Error(error.message)
  return data
}

// Farmer: my 90% share per order
export async function fetchFarmerSettlements(farmerId) {
  const { data, error } = await supabase
    .from('settlements')
    .select('*, orders(customer_name, created_at, pickup_hubs(store_name))')
    .eq('farmer_id', farmerId)
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) throw new Error('Could not load settlements: ' + error.message)
  return data
}

// Hub: my 10% commission per order
export async function fetchHubSettlements(hubId) {
  const { data, error } = await supabase
    .from('settlements')
    .select('*, orders(customer_name, created_at, farmers(full_name))')
    .eq('hub_id', hubId)
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) throw new Error('Could not load commission records: ' + error.message)
  return data
}

// Shipments from a farmer to a store (one record per farmer + store + delivery date)
export async function fetchDispatchRecords(column, id) {
  const { data, error } = await supabase
    .from('dispatch_records')
    .select('*, farmers(full_name), pickup_hubs(store_name)')
    .eq(column, id)
    .order('delivery_date', { ascending: false })
    .limit(50)
  if (error) throw new Error('Could not load shipment records: ' + error.message)
  return data
}
