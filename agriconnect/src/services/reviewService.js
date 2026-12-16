import { supabase } from '../lib/supabaseClient'

// The database checks: it must be YOUR purchase, already collected, and not reviewed before.
// A trigger then recalculates the farmer's average rating from all reviews.
export async function submitReview(orderItemId, rating, comment) {
  const { error } = await supabase.rpc('submit_review', {
    p_order_item_id: orderItemId, p_rating: rating, p_comment: comment || null,
  })
  if (error) throw new Error(error.message)
}

export async function fetchMyReviews(customerId) {
  const { data, error } = await supabase.from('reviews').select('*').eq('customer_id', customerId)
  if (error) throw new Error('Could not load your reviews: ' + error.message)
  return data
}

export async function fetchFarmerReviews(farmerId, limit = 50) {
  const { data, error } = await supabase
    .from('reviews').select('*').eq('farmer_id', farmerId)
    .order('created_at', { ascending: false }).limit(limit)
  if (error) throw new Error('Could not load reviews: ' + error.message)
  return data
}

export async function fetchFarmerRating(farmerId) {
  const { data, error } = await supabase
    .from('farmers').select('avg_rating, rating_count').eq('id', farmerId).single()
  if (error) throw new Error('Could not load your rating: ' + error.message)
  return data
}

// Payment/settlement records (all SIMULATED). RLS: a farmer sees only their own.
export async function fetchMySettlements(farmerId) {
  const { data, error } = await supabase
    .from('settlements')
    .select('*, orders(customer_name, created_at)')
    .eq('farmer_id', farmerId)
    .order('created_at', { ascending: false })
    .limit(10)
  if (error) throw new Error('Could not load settlements: ' + error.message)
  return data
}
