import { supabase } from '../lib/supabaseClient'

// Active, in-stock crops whose farmer can deliver to this hub (the database applies the radius rule).
export async function fetchMarketplace(hubId) {
  const { data, error } = await supabase.rpc('marketplace_crops', { p_hub_id: hubId })
  if (error) throw new Error('Could not load crops: ' + error.message)
  return data
}
