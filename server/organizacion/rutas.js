// @ts-check
// Organization routes: teams with their leader and biller history, and the options to assign them.
import { normalizeNullableText, normalizeText } from '../../shared/text.js'
import { cargarOpcionesOrganizacion } from './datos.js'

const NOMBRE_EQUIPO_INTERNO = 'Equipo administrativo'

/**
 * Mount after the admin guards.
 * @param {import('express').Express} app
 * @param {{ adminSupabase: import('../platform/supabase.js').Db, jsonError: typeof import('../platform/http/errors.js').jsonError, requireAdminReauthentication: import('express').RequestHandler }} deps
 */
export function registrarRutasOrganizacion(app, { adminSupabase, jsonError, requireAdminReauthentication }) {
  app.get(
    '/admin/organization-options',
    async (_req, res) => {
      try {
        res.json(await cargarOpcionesOrganizacion(adminSupabase))
      } catch (error) {
        jsonError(res, 500, 'No se pudo cargar la estructura organizacional.', error?.message)
      }
    }
  )

  app.get('/admin/teams', async (_req, res) => {
    const options = await cargarOpcionesOrganizacion(adminSupabase)
    const { data: members, error } = await adminSupabase.from('activador_equipo_historial')
      .select('activador_id,equipo_id').is('fin', null)
    if (error) {
      jsonError(res, 500, 'No se pudo contar los integrantes.', error.message)
      return
    }
    const memberCount = new Map()
    for (const member of members ?? []) memberCount.set(member.equipo_id, (memberCount.get(member.equipo_id) ?? 0) + 1)
    res.json({ ...options, equipos: options.equipos.map((team) => ({ ...team, integrantes: memberCount.get(team.id) ?? 0 })) })
  })

  app.get('/admin/teams/:teamId', async (req, res) => {
    const teamId = normalizeText(req.params.teamId)
    const [{ data: memberships, error: membershipsError }, { data: history, error: historyError }] = await Promise.all([
      adminSupabase.from('activador_equipo_historial').select('activador_id').eq('equipo_id', teamId).is('fin', null),
      adminSupabase.from('equipo_lider_historial').select('id,lider_id,inicio,fin,motivo').eq('equipo_id', teamId).order('inicio', { ascending: false }),
    ])
    const memberIds = (memberships ?? []).map((item) => item.activador_id)
    const { data: members, error: membersError } = memberIds.length && !membershipsError
      ? await adminSupabase.from('activadores').select('usuario_id,nombre,email,estado,plaza,plaza_base').in('usuario_id', memberIds).order('nombre')
      : { data: [], error: null }
    const schemaError = membershipsError || membersError || historyError
    if (schemaError) {
      jsonError(res, 500, 'No se pudo cargar el detalle del equipo.', schemaError.message)
      return
    }
    res.json({ integrantes: members ?? [], historial: history ?? [] })
  })

  app.post('/admin/teams', async (req, res) => {
    const numero = Number(req.body?.numero)
    const nombre = normalizeText(req.body?.nombre) || NOMBRE_EQUIPO_INTERNO
    const plazaId = normalizeNullableText(req.body?.plaza_id)
    const liderId = normalizeNullableText(req.body?.lider_id)
    if (!Number.isSafeInteger(numero) || numero <= 0) {
      jsonError(res, 400, 'Número de equipo es obligatorio.')
      return
    }
    if (!plazaId) {
      jsonError(res, 400, 'Plaza es obligatoria.')
      return
    }
    const { data: duplicateTeam, error: duplicateError } = await adminSupabase.from('equipos')
      .select('id').eq('numero', numero).limit(1)
    if (duplicateError) { jsonError(res, 500, 'No se pudo validar el numero de equipo.', duplicateError.message); return }
    if (duplicateTeam?.length) { jsonError(res, 409, 'Ya existe un equipo con ese numero.'); return }
    const { data: team, error } = await adminSupabase.from('equipos').insert({
      numero, nombre, plaza_id: plazaId, lider_actual_id: null, activo: true,
    }).select('*').single()
    if (error) { jsonError(res, 500, 'No se pudo crear el equipo.', error.message); return }
    if (liderId) {
      const { error: leaderError } = await adminSupabase.rpc('asignar_lider_equipo', { p_equipo_id: team.id, p_lider_id: liderId, p_motivo: 'Creacion administrativa de equipo' })
      if (leaderError) {
        await adminSupabase.from('equipos').delete().eq('id', team.id)
        jsonError(res, 409, 'No se pudo asignar el lider.', leaderError.message)
        return
      }
    }
    res.status(201).json({ team: { ...team, lider_actual_id: liderId } })
  })

  app.patch('/admin/teams/:teamId', async (req, res) => {
    const teamId = normalizeText(req.params.teamId)
    const numero = Number(req.body?.numero)
    const nombre = normalizeText(req.body?.nombre)
    const plazaId = normalizeNullableText(req.body?.plaza_id)
    const facturadorId = normalizeNullableText(req.body?.facturador_id)
    const liderId = normalizeNullableText(req.body?.lider_id)
    const activo = req.body?.activo
    if (!teamId || !Number.isSafeInteger(numero) || numero <= 0 || !nombre || typeof activo !== 'boolean') {
      jsonError(res, 400, 'Numero, nombre y estado son obligatorios.')
      return
    }
    const { data: duplicateTeam, error: duplicateError } = await adminSupabase.from('equipos')
      .select('id').eq('numero', numero).neq('id', teamId).limit(1)
    if (duplicateError) { jsonError(res, 500, 'No se pudo validar el numero de equipo.', duplicateError.message); return }
    if (duplicateTeam?.length) { jsonError(res, 409, 'Ya existe un equipo con ese numero.'); return }
    const { error } = await adminSupabase.rpc('actualizar_equipo_organizacion', {
      p_equipo_id: teamId, p_numero: numero, p_nombre: nombre, p_plaza_id: plazaId,
      p_facturador_id: facturadorId, p_lider_id: liderId, p_activo: activo, p_inicio: new Date().toISOString(),
      p_motivo: 'Edicion administrativa de equipo',
    })
    if (error) {
      jsonError(res, error.code === '23P01' || error.code === '23505' ? 409 : 500, 'No se pudo actualizar el equipo.', error.message)
      return
    }
    res.json({ ok: true })
  })

  app.delete('/admin/teams/:teamId', requireAdminReauthentication, async (req, res) => {
    const teamId = normalizeText(req.params.teamId)
    if (!teamId) { jsonError(res, 400, 'Parametro teamId requerido.'); return }

    const { data: team, error: teamError } = await adminSupabase.from('equipos').select('*').eq('id', teamId).maybeSingle()
    if (teamError) { jsonError(res, 500, 'No se pudo leer el equipo.', teamError.message); return }
    if (!team) { jsonError(res, 404, 'Equipo no encontrado.'); return }

    const checks = await Promise.all([
      adminSupabase.from('activadores').select('usuario_id', { count: 'exact', head: true }).eq('equipo_id', teamId),
      adminSupabase.from('equipo_lider_historial').select('id', { count: 'exact', head: true }).eq('equipo_id', teamId),
    ])
    const failed = checks.find((item) => item.error)
    if (failed) { jsonError(res, 500, 'No se pudo verificar relaciones del equipo.', failed.error.message); return }
    if (checks.some((item) => (item.count ?? 0) > 0)) { res.status(409).json({ ok: false, deleted: false, message: 'No se puede eliminar el equipo porque tiene integrantes o historial relacionado. Debe deshabilitarse.' }); return }

    const { error: deleteErr } = await adminSupabase.from('equipos').delete().eq('id', teamId)
    if (deleteErr) { jsonError(res, deleteErr.code === '23503' ? 409 : 500, deleteErr.code === '23503' ? 'No se puede eliminar el equipo porque tiene información relacionada. Debe deshabilitarse.' : 'No se pudo eliminar el equipo.', deleteErr.message); return }
    res.json({ ok: true, deleted: true, message: 'Equipo eliminado correctamente.' })
  })
}
