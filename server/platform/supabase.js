// @ts-check
import { createClient } from '@supabase/supabase-js'

/** @typedef {import('../../supabase/database.types').Database} Database */
/** @typedef {import('@supabase/supabase-js').SupabaseClient<Database>} Db */

const NO_SESSION = { autoRefreshToken: false, persistSession: false }

/**
 * @param {{ SUPABASE_URL?: string, SUPABASE_SERVICE_ROLE_KEY?: string }} env
 * @returns {Db}
 */
export function createAdminClient(env) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: NO_SESSION })
}

/**
 * @param {{ SUPABASE_URL?: string, VITE_SUPABASE_ANON_KEY?: string }} env
 * @param {string} token
 * @returns {Db}
 */
export function createUserClient(env, token) {
  return createClient(env.SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
    auth: NO_SESSION,
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
}
