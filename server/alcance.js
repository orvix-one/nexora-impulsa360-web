// @ts-check
// What each portal user may read. Resolved once per request; queries cannot be built without it.
import { esUuid } from '../shared/uuid.js'

/**
 * `banco` sees every activation for now; it becomes a per-client scope with multi-client.
 * @typedef {{ tipo: 'global' } | { tipo: 'banco' } | { tipo: 'lider', liderId: string, userIds: string[] }} Alcance
 */

/**
 * @param {unknown[] | null | undefined} userIds
 * @param {unknown} liderId
 */
export function expresionAlcanceLider(userIds, liderId) {
  if (!esUuid(liderId)) return ''
  const historico = `lider_id_registro.eq.${liderId}`
  const integrantes = [...new Set((userIds ?? []).filter(esUuid))]
  if (!integrantes.length) return historico
  return `${historico},and(lider_id_registro.is.null,usuario_id.in.(${integrantes.join(',')}))`
}

/**
 * Throws without a known scope, so a forgotten scope fails loudly instead of returning every row.
 * @template {{ or: (expresion: string) => any }} Q
 * @param {Q} query Activaciones query.
 * @param {Alcance} alcance
 * @returns {Q | null} Null when the scope authorizes nothing.
 */
export function aplicarAlcance(query, alcance) {
  switch (alcance?.tipo) {
    case 'global':
    case 'banco':
      return query
    case 'lider': {
      const expresion = expresionAlcanceLider(alcance.userIds, alcance.liderId)
      return expresion ? query.or(expresion) : null
    }
    default:
      throw new Error('Consulta de activaciones sin alcance.')
  }
}

/**
 * Integrantes = who currently belongs to a team the leader leads, plus whoever has them as lider_id.
 * @param {import('./platform/supabase.js').Db} db
 * @param {{ usuario_id: string, isAdmin: boolean, roles?: string[], rol?: string }} user
 * @returns {Promise<{ alcance: Alcance | null, error: unknown }>} `alcance: null` means no access.
 */
export async function resolverAlcance(db, user) {
  const roles = user.roles ?? [user.rol]
  if (user.isAdmin) return { alcance: { tipo: 'global' }, error: null }
  if (roles.includes('banco')) return { alcance: { tipo: 'banco' }, error: null }
  if (!roles.includes('lider')) return { alcance: null, error: null }

  const [porLider, equipos] = await Promise.all([
    db.from('activadores').select('usuario_id').eq('lider_id', user.usuario_id),
    db.from('equipos').select('id').eq('lider_actual_id', user.usuario_id),
  ])
  const error = porLider.error ?? equipos.error
  if (error) return { alcance: null, error }
  const equipoIds = (equipos.data ?? []).map((item) => item.id)
  const membresias = equipoIds.length
    ? await db.from('activador_equipo_historial').select('activador_id').in('equipo_id', equipoIds).is('fin', null)
    : { data: [], error: null }
  if (membresias.error) return { alcance: null, error: membresias.error }
  const userIds = [...new Set([
    ...(porLider.data ?? []).map((item) => item.usuario_id),
    ...(membresias.data ?? []).map((item) => item.activador_id),
  ])]
  return { alcance: { tipo: 'lider', liderId: user.usuario_id, userIds }, error: null }
}

/**
 * @param {import('./platform/supabase.js').Db} db
 * @param {(res: any, statusCode: number, message: string, details?: unknown) => void} jsonError
 */
export function exigirAlcance(db, jsonError) {
  /** @param {any} req @param {any} res @param {Function} next */
  return async function exigirAlcanceMiddleware(req, res, next) {
    const { alcance, error } = await resolverAlcance(db, req.user)
    if (error) { jsonError(res, 500, 'No se pudo resolver el alcance del usuario.', error); return }
    if (!alcance) { jsonError(res, 403, 'Tu rol no tiene acceso a estos datos.'); return }
    req.alcance = alcance
    next()
  }
}
