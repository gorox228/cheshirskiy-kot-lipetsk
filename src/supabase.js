import { createClient } from '@supabase/supabase-js'

// Public project URL & publishable key (safe for browser use; protected by PostgreSQL Row Level Security)
export const SUPABASE_URL = 'https://bviwgrbkbvmsfoyycbgn.supabase.co'
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_24EKGBpPE4ZMQVr7qfQiUQ_CQ6Luk7Z'

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
})
