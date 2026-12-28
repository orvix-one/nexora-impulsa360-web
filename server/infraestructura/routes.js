// @ts-check
import { RESPALDO_ESTADO_KEY } from '../mantenimiento/respaldoDb.js'
import { R2_USO_KEY } from '../r2.js'
import { estimarCapacidad, R2_FREE_PLAN_STORAGE_BYTES, resolverLimiteBaseDatos } from './rules.js'

/** @param {unknown} error @param {string} fallback */
const mensajeDe = (error, fallback) => (error instanceof Error ? error.message : fallback)

/** @param {import('express').Express} app @param {import('../dependencies.js').Dependencies} deps */
export function registrarRutasInfraestructura(app, { adminSupabase, jsonError, activacionesBucket, r2, r2Respaldos, databaseLimitMb }) {
  const limiteBaseDatosBytes = resolverLimiteBaseDatos(databaseLimitMb)

  /** @param {string} key @returns {Promise<{ data: any, error: unknown }>} */
  async function leerJsonRespaldos(key) {
    if (!r2Respaldos) return { data: null, error: null }
    try {
      return { data: await r2Respaldos.getJson(key), error: null }
    } catch (error) {
      return { data: null, error }
    }
  }

  app.get('/admin/storage/summary', async (_req, res) => {
    const contarActivaciones = () => adminSupabase.from('activaciones').select('id', { count: 'exact', head: true })
    const [activaciones, conFoto, bandeja, baseDatos, uso, respaldo] = await Promise.all([
      contarActivaciones(),
      contarActivaciones().not('foto_url', 'is', null).neq('foto_url', ''),
      adminSupabase.rpc('get_storage_usage_bytes', { p_bucket: activacionesBucket }).single(),
      adminSupabase.rpc('get_database_size_bytes'),
      leerJsonRespaldos(R2_USO_KEY),
      leerJsonRespaldos(RESPALDO_ESTADO_KEY),
    ])

    const consultaFallida = [activaciones, conFoto, bandeja, baseDatos].find(({ error }) => error)
    if (consultaFallida) {
      jsonError(res, 500, 'No se pudo medir el uso de Supabase.', consultaFallida.error.message)
      return
    }

    const baseDatosBytes = Number(baseDatos.data)
    const fotosR2 = uso.data?.fotos ?? null
    const respaldosBytes = uso.data?.respaldos?.totalBytes ?? null

    let r2UnavailableReason = null
    if (!r2 || !r2Respaldos) r2UnavailableReason = 'R2 no esta configurado.'
    else if (uso.error) r2UnavailableReason = mensajeDe(uso.error, 'No se pudo leer el uso de R2.')
    else if (!uso.data) r2UnavailableReason = 'El uso se mide cada madrugada; aun no hay medicion.'

    res.json({
      summary: {
        capacidad: estimarCapacidad({
          activaciones: activaciones.count ?? 0,
          activacionesConFoto: conFoto.count ?? 0,
          baseDatosBytes,
          limiteBaseDatosBytes,
          fotosBytes: fotosR2?.totalBytes ?? null,
          respaldosBytes,
        }),
        database_size_bytes: baseDatosBytes,
        database_limit_bytes: limiteBaseDatosBytes,
        storage_used_bytes: Number(bandeja.data?.total_bytes ?? 0),
        r2_used_bytes: fotosR2?.totalBytes ?? null,
        r2_objects_count: fotosR2?.totalObjects ?? null,
        r2_limit_bytes: R2_FREE_PLAN_STORAGE_BYTES,
        r2_backup_bytes: respaldosBytes,
        r2_measured_at: uso.data?.medido ?? null,
        r2_unavailable_reason: r2UnavailableReason,
        respaldo: respaldo.error
          ? { ok: false, error: mensajeDe(respaldo.error, 'No se pudo leer el estado del respaldo.') }
          : respaldo.data,
      },
    })
  })
}
