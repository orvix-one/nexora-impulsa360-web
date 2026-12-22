// @ts-check
// Filters shared by the activations list and both exports, applied in SQL so the count and the Excel always match.
const FECHA = /^(\d{4}-\d{2}-\d{2})/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ENTERO = /^[1-9]\d{0,9}$/

/**
 * @typedef {object} FiltrosActivaciones
 * @property {string} plaza Plaza id.
 * @property {number | null} municipio Municipio id.
 * @property {string} impulsador
 * @property {string} fechaDesde
 * @property {string} fechaHasta
 * @property {number[]} [municipiosDePlaza] Municipios grouped by `plaza`, resolved by `resolverMunicipiosDePlaza`.
 */

/** @param {unknown} value */
function soloFecha(value) {
  return String(value ?? '').trim().match(FECHA)?.[1] ?? ''
}

/** @param {unknown} value */
function texto(value) {
  return typeof value === 'string' ? value.trim() : ''
}

/** @param {Record<string, unknown>} [raw] @returns {FiltrosActivaciones} */
export function normalizarFiltros(raw = {}) {
  let fechaDesde = soloFecha(raw.fechaDesde)
  let fechaHasta = soloFecha(raw.fechaHasta)
  if (fechaDesde && fechaHasta && fechaDesde > fechaHasta) [fechaDesde, fechaHasta] = [fechaHasta, fechaDesde]
  const plaza = texto(raw.plaza)
  const municipio = texto(raw.municipio)
  return {
    plaza: UUID.test(plaza) ? plaza : '',
    municipio: ENTERO.test(municipio) ? Number(municipio) : null,
    impulsador: texto(raw.impulsador),
    fechaDesde,
    fechaHasta,
  }
}

/** @param {string} value */
export function escaparLike(value) {
  return String(value).replace(/[\\%_]/g, (char) => `\\${char}`)
}

/** @param {import('./plataforma/supabase.js').Db} adminSupabase @param {FiltrosActivaciones} filtros @returns {Promise<FiltrosActivaciones>} */
export async function resolverMunicipiosDePlaza(adminSupabase, filtros) {
  if (!filtros.plaza) return filtros
  const { data, error } = await adminSupabase.from('plaza_municipios').select('municipio_id').eq('plaza_id', filtros.plaza)
  if (error) throw error
  return { ...filtros, municipiosDePlaza: (data ?? []).map((fila) => fila.municipio_id) }
}

// An activation belongs to the plaza grouping its municipio; only without a municipio does the stored plaza count.
/** @param {any} query @param {string} plazaId @param {number[]} municipios */
function aplicarPlaza(query, plazaId, municipios) {
  const sinMunicipio = `and(municipio_id.is.null,plaza_base_id_registro.eq.${plazaId})`
  return query.or(municipios.length ? `municipio_id.in.(${municipios.join(',')}),${sinMunicipio}` : sinMunicipio)
}

/** @param {any} query @param {FiltrosActivaciones} filtros */
export function aplicarFiltrosActivaciones(query, filtros) {
  if (filtros.fechaDesde) query = query.gte('fecha_activacion', filtros.fechaDesde)
  if (filtros.fechaHasta) query = query.lte('fecha_activacion', filtros.fechaHasta)
  if (filtros.municipio) query = query.eq('municipio_id', filtros.municipio)
  if (filtros.impulsador) query = query.ilike('impulsador', `%${escaparLike(filtros.impulsador)}%`)
  if (filtros.plaza) query = aplicarPlaza(query, filtros.plaza, filtros.municipiosDePlaza ?? [])
  return query
}
