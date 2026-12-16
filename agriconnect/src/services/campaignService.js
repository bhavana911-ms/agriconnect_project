// Group-buy campaigns. While a campaign is OPEN for a store + date, new orders from customers for
// that farmer, store and date are attached to it automatically (see place_order in the database).
import { supabase } from '../lib/supabaseClient'

export async function fetchMyCampaigns(farmerId) {
  const { data, error } = await supabase
    .from('campaigns')
    .select('*, pickup_hubs(store_name, address)')
    .eq('farmer_id', farmerId)
    .order('delivery_date', { ascending: false })
  if (error) throw new Error('Could not load campaigns: ' + error.message)
  return data
}

// Actual totals per campaign, counted from valid (paid, not cancelled) orders only.
export async function fetchCampaignProgress(farmerId) {
  const { data, error } = await supabase
    .from('orders')
    .select('id, campaign_id, customer_id, order_items(qty_kg)')
    .eq('farmer_id', farmerId)
    .eq('payment_status', 'paid')
    .neq('status', 'cancelled')
    .not('campaign_id', 'is', null)
  if (error) throw new Error('Could not load campaign totals: ' + error.message)

  const progress = {}
  data.forEach((o) => {
    const p = (progress[o.campaign_id] ||= { kg: 0, orders: 0, customers: new Set() })
    p.orders += 1
    p.customers.add(o.customer_id)
    o.order_items.forEach((i) => {
      p.kg = Math.round((p.kg + Number(i.qty_kg)) * 100) / 100
    })
  })
  Object.values(progress).forEach((p) => {
    p.customers = p.customers.size
  })
  return progress
}

// Stores within the farmer's delivery radius
export async function fetchHubsForFarmer() {
  const { data, error } = await supabase.rpc('hubs_for_farmer')
  if (error) throw new Error('Could not load stores: ' + error.message)
  return data
}

export async function createCampaign({ farmerId, hubId, title, deliveryDate, threshold }) {
  const { error } = await supabase.from('campaigns').insert({
    farmer_id: farmerId, hub_id: hubId, title, delivery_date: deliveryDate,
    dispatch_threshold_kg: threshold || null,
  })
  if (error) {
    if (error.code === '23505') throw new Error('You already have a campaign for that store and date.')
    throw new Error('Could not create the campaign: ' + error.message)
  }
}

export async function setCampaignStatus(id, status) {
  const { error } = await supabase.from('campaigns').update({ status }).eq('id', id)
  if (error) throw new Error('Could not update the campaign: ' + error.message)
}

export async function deleteCampaign(id) {
  const { error } = await supabase.from('campaigns').delete().eq('id', id)
  if (error) throw new Error('Could not delete the campaign: ' + error.message)
}
