// @ts-check
import { esUuid } from '../../shared/uuid.js'

/** @typedef {{ plaza: string, municipio: number | '', impulsador: string, fechaDesde: string, fechaHasta: string }} FiltrosBitacora */

/** @type {[keyof FiltrosBitacora, string][]} */
const PARAMETROS = [
  ['fechaDesde', 'desde'],
  ['fechaHasta', 'hasta'],
  ['impulsador', 'impulsador'],
  ['plaza', 'plaza'],
  ['municipio', 'municipio'],
]
const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/
const ENTERO = /^[1-9]\d{0,9}$/
const MAX_VALOR = 200

/** @param {Record<string, unknown>} query @returns {FiltrosBitacora} */
export function filtrosDesdeQuery(query) {
  /** @param {string} param */
  const leer = (param) => {
    const raw = query[param]
    const valor = Array.isArray(raw) ? raw[0] : raw
    return typeof valor === 'string' ? valor.trim().slice(0, MAX_VALOR) : ''
  }
  /** @param {string} param */
  const leerFecha = (param) => (FECHA_ISO.test(leer(param)) ? leer(param) : '')
  return {
    plaza: esUuid(leer('plaza')) ? leer('plaza') : '',
    municipio: ENTERO.test(leer('municipio')) ? Number(leer('municipio')) : '',
    impulsador: leer('impulsador'),
    fechaDesde: leerFecha('desde'),
    fechaHasta: leerFecha('hasta'),
  }
}

/** @param {FiltrosBitacora} filtros @returns {Record<string, string>} */
export function filtrosAQuery(filtros) {
  /** @type {Record<string, string>} */
  const query = {}
  for (const [clave, param] of PARAMETROS) if (filtros[clave]) query[param] = String(filtros[clave])
  return query
}

/** @param {FiltrosBitacora} a @param {FiltrosBitacora} b */
export function mismosFiltros(a, b) {
  return PARAMETROS.every(([clave]) => a[clave] === b[clave])
}
