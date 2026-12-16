import { supabase } from '../lib/supabaseClient'

export async function saveCustomerLocation(userId, { address, lat, lng }) {
  const { error } = await supabase.from('customers').update({ address, lat, lng }).eq('id', userId)
  if (error) throw new Error('Could not save your location: ' + error.message)
}

export async function savePreferredHub(userId, hubId) {
  const { error } = await supabase.from('customers').update({ preferred_hub_id: hubId }).eq('id', userId)
  if (error) throw new Error('Could not save your pickup store: ' + error.message)
}
