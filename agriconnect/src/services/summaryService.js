// Delivery summary + group-order aggregation. The database does the maths (never the browser):
//   farmer_delivery_summary(date)  -> totals, crop-wise and hub-wise quantities
//   v_group_orders (view)          -> orders combined by farmer + crop + hub + delivery date + campaign
// Only PAID and NOT-cancelled orders are counted, and each order line is counted exactly once.
import { supabase } from '../lib/supabaseClient'

export async function fetchDeliverySummary(date) {
  const { data, error } = await supabase.rpc('farmer_delivery_summary', { p_date: date })
  if (error) throw new Error('Could not load the delivery summary: ' + error.message)
  return data
}

export async function fetchGroupOrders(farmerId, date) {
  const { data, error } = await supabase
    .from('v_group_orders')
    .select('*')
    .eq('farmer_id', farmerId)
    .eq('delivery_date', date)
    .order('hub_name')
    .order('crop_name')
  if (error) throw new Error('Could not load group orders: ' + error.message)
  return data
}

// kg per delivery date from today onwards (for the date chips)
export async function fetchUpcomingTotals(farmerId, fromDate) {
  const { data, error } = await supabase
    .from('v_group_orders')
    .select('delivery_date, total_kg')
    .eq('farmer_id', farmerId)
    .gte('delivery_date', fromDate)
  if (error) throw new Error('Could not load upcoming deliveries: ' + error.message)
  const byDate = {}
  data.forEach((r) => {
    byDate[r.delivery_date] = (byDate[r.delivery_date] || 0) + Number(r.total_kg)
  })
  return byDate
}
