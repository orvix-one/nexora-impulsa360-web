// @ts-check
import { esUuid } from '../../shared/uuid.js'

/** @param {import('../platform/supabase.js').Db} adminSupabase */
export async function attachActivationCreatorEmail(adminSupabase, rows) {
  const ids = [...new Set(rows.map((row) => row?.usuario_id).filter(esUuid))]
  const correos = new Map()
  if (ids.length) {
    const { data, error } = await adminSupabase.from('activadores').select('usuario_id,email').in('usuario_id', ids)
    if (error) throw error
    for (const perfil of data ?? []) {
      const email = typeof perfil.email === 'string' ? perfil.email.trim() : ''
      correos.set(perfil.usuario_id, email || null)
    }
  }
  return rows.map((row) => ({ ...row, usuario_email: correos.get(row.usuario_id) ?? null }))
}
