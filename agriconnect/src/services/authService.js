// All authentication calls live here. Components never call supabase.auth directly.
import { supabase } from '../lib/supabaseClient'

function friendlyAuthError(error) {
  const msg = (error?.message || '').toLowerCase()
  if (msg.includes('already registered') || msg.includes('already been registered'))
    return 'This email is already registered. Please log in instead.'
  if (msg.includes('invalid login credentials')) return 'Incorrect email or password.'
  if (msg.includes('email not confirmed'))
    return 'Please confirm your email first (check your inbox), then log in.'
  if (msg.includes('database error saving new user'))
    return 'Could not create the account. Please re-check every field (phone number and location especially) and try again.'
  if (msg.includes('rate limit') || msg.includes('too many'))
    return 'Too many attempts. Please wait a minute and try again.'
  if (msg.includes('failed to fetch') || msg.includes('network'))
    return 'Cannot reach the server. Check your internet connection.'
  return error?.message || 'Something went wrong. Please try again.'
}

// details = role-specific fields. The database trigger "handle_new_user" reads them
// and creates the profile + farmer/customer/hub row in the same step.
export async function registerUser({ email, password, role, details }) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { data: { role, ...details } },
  })
  if (error) throw new Error(friendlyAuthError(error))
  // No session means Supabase is waiting for the user to confirm their email.
  return { needsEmailConfirmation: !data.session }
}

export async function loginUser(email, password) {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  })
  if (error) throw new Error(friendlyAuthError(error))
}

export async function logoutUser() {
  const { error } = await supabase.auth.signOut()
  if (error) throw new Error(friendlyAuthError(error))
}

// Loads the logged-in user's profile and role-specific row from the database.
export async function fetchAccount(userId) {
  const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', userId).single()
  if (error) throw new Error('Could not load your profile: ' + error.message)

  let query
  if (profile.role === 'farmer') query = supabase.from('farmers').select('*').eq('id', userId)
  else if (profile.role === 'customer') query = supabase.from('customers').select('*').eq('id', userId)
  else query = supabase.from('pickup_hubs').select('*').eq('owner_id', userId)

  const { data: roleData, error: roleError } = await query.single()
  if (roleError) throw new Error('Could not load your account details: ' + roleError.message)
  return { profile, roleData }
}
