// @ts-check
// Territory routes: the bank's plazas over real geography (municipios) and the links between them.
import { foldText, normalizeNullableText, normalizeText } from '../../shared/text.js'
import { cargarMunicipios } from '../viajes.js'
import { registrarRutasPlazaMunicipios } from './plazaMunicipios.js'

/**
 * @typedef {object} DependenciasTerritorio
 * @property {import('../platform/supabase.js').Db} adminSupabase
 * @property {typeof import('../platform/http/errors.js').jsonError} jsonError
 * @property {import('express').RequestHandler} [requireAdminReauthentication]
 */

/**
 * @param {import('express').Express} app
 * @param {DependenciasTerritorio} deps
 */
export function registrarRutasPortalTerritorio(app, { adminSupabase, jsonError }) {
  app.get('/portal/plazas', async (_req, res) => {
    const { data, error } = await adminSupabase.from('plazas').select('id,nombre').eq('activa', true).order('nombre')
    if (error) { jsonError(res, 500, 'No se pudo obtener las plazas.', error.message); return }
    res.json({ plazas: data ?? [] })
  })
  app.get('/portal/municipios', async (_req, res) => {
    const municipios = await cargarMunicipios(adminSupabase)
    res.setHeader('Cache-Control', 'private, max-age=3600')
    res.json({ municipios })
  })
}

/**
 * Mount after the admin guards.
 * @param {import('express').Express} app
 * @param {Required<DependenciasTerritorio>} deps
 */
export function registrarRutasTerritorio(app, { adminSupabase, jsonError, requireAdminReauthentication }) {
  registrarRutasPlazaMunicipios(app, { adminSupabase, jsonError, requireAdminReauthentication })

  app.get('/admin/plazas', async (_req, res) => {
    const { data, error } = await adminSupabase.from('plazas').select('id,nombre,nombre_normalizado,activa').order('nombre')
    if (error) { jsonError(res, 500, 'No se pudo obtener las plazas.', error.message); return }
    res.json({ plazas: data ?? [] })
  })

  app.patch('/admin/plazas/:plazaId', async (req, res) => {
    const plazaId = normalizeText(req.params.plazaId)
    if (!plazaId) { jsonError(res, 400, 'Parametro plazaId requerido.'); return }
    const nombre = normalizeNullableText(req.body?.nombre)
    const activa = req.body?.activa
    const updates = {}
    if (nombre != null) updates.nombre = nombre
    if (typeof activa === 'boolean') updates.activa = activa
    if (Object.keys(updates).length === 0) { jsonError(res, 400, 'Nada que actualizar.'); return }
    if (updates.nombre) updates.nombre_normalizado = foldText(updates.nombre)
    const { error } = await adminSupabase.from('plazas').update(updates).eq('id', plazaId)
    if (error) { jsonError(res, 500, 'No se pudo actualizar la plaza.', error.message); return }
    res.json({ ok: true })
  })
}
