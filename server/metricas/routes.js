// @ts-check
import { noCache } from '../platform/http/errors.js'
import { aplicarAlcance } from '../alcance.js'
import { cargarActivacionesMetricas } from './activaciones.js'
import { cargarEventosMetricas } from './eventos.js'

/** @param {import('express').Express} app @param {import('../dependencies.js').Dependencies} deps */
export function registrarRutasMetricas(app, { adminSupabase, jsonError, metricsPageSize }) {
  app.get('/portal/metrics/activations', async (req, res) => {
    const construirConsulta = (select, options) => {
      return aplicarAlcance(adminSupabase.from('activaciones').select(select, options), req.alcance)
    }
    let activations
    try {
      activations = await cargarActivacionesMetricas({ construirConsulta, pageSize: metricsPageSize })
    } catch (error) {
      jsonError(res, 500, 'No se pudo obtener activaciones.', error?.message)
      return
    }
    noCache(res)
    res.json({ activations, generatedAt: new Date().toISOString() })
  })

  app.get('/portal/metrics/eventos', async (req, res) => {
    let eventos
    try {
      eventos = await cargarEventosMetricas(adminSupabase, req.alcance)
    } catch (error) {
      jsonError(res, 500, 'No se pudo obtener los eventos.', error?.message)
      return
    }
    noCache(res)
    res.json({ eventos })
  })
}
