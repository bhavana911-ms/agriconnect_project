// The ONLY place where the Supabase client is created.
// Every service file (auth, crops, orders...) imports { supabase } from here.
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase settings. Create a .env file (see .env.example) with ' +
      'VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then restart "npm run dev".'
  )
}

// The anon key is safe in the browser because Row Level Security protects the data.
// Supabase keeps the login session (a token, not your data) in the browser so users stay logged in after refresh.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
