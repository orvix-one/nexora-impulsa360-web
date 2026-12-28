// @ts-check
const MB = 1024 * 1024
const GB = 1024 * MB
const SUPABASE_FREE_DATABASE_BYTES = 500 * MB
export const R2_FREE_PLAN_STORAGE_BYTES = 10 * GB

/** @param {string | undefined} rawMegabytes */
export function resolverLimiteBaseDatos(rawMegabytes) {
  const parsed = Number.parseFloat(String(rawMegabytes ?? ''))
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * MB) : SUPABASE_FREE_DATABASE_BYTES
}

/** @typedef {{ activaciones_restantes: number | null, limite: 'database' | 'storage' | null, bytes_por_foto: number | null }} Capacidad */

/**
 * @param {{
 *   activaciones: number,
 *   activacionesConFoto: number,
 *   baseDatosBytes: number | null,
 *   limiteBaseDatosBytes: number,
 *   fotosBytes: number | null,
 *   respaldosBytes: number | null,
 * }} uso
 * @returns {Capacidad}
 */
export function estimarCapacidad({ activaciones, activacionesConFoto, baseDatosBytes, limiteBaseDatosBytes, fotosBytes, respaldosBytes }) {
  const bytesPorFoto = fotosBytes && activacionesConFoto ? fotosBytes / activacionesConFoto : null
  const bytesPorActivacion = baseDatosBytes && activaciones ? baseDatosBytes / activaciones : null

  const porFotos = bytesPorFoto === null
    ? null
    : Math.max(0, Math.floor((R2_FREE_PLAN_STORAGE_BYTES - fotosBytes - (respaldosBytes ?? 0)) / bytesPorFoto))
  const porBaseDatos = bytesPorActivacion === null
    ? null
    : Math.max(0, Math.floor((limiteBaseDatosBytes - baseDatosBytes) / bytesPorActivacion))

  const redondeado = bytesPorFoto === null ? null : Math.round(bytesPorFoto)
  if (porFotos === null && porBaseDatos === null) return { activaciones_restantes: null, limite: null, bytes_por_foto: redondeado }
  if (porBaseDatos === null || (porFotos !== null && porFotos <= porBaseDatos)) {
    return { activaciones_restantes: porFotos, limite: 'storage', bytes_por_foto: redondeado }
  }
  return { activaciones_restantes: porBaseDatos, limite: 'database', bytes_por_foto: redondeado }
}
