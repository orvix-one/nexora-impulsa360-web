// @ts-check
import { secondaryPhotoLabel } from '../../../shared/activationEditing.js'
import { normalizeText } from '../../../shared/text.js'
import { etiquetaCiudadActivacion, etiquetaOrigenZona } from '../plazas.js'

/** @typedef {Record<string, any>} Fila */
/** @typedef {{ key: string, label: string, value: any, image: boolean, fotoUrl: string }} CampoDetalle */

const ZONA_BOLIVIA = 'America/La_Paz'
const formatoFechaHora = new Intl.DateTimeFormat('es-BO', { dateStyle: 'short', timeStyle: 'medium', timeZone: ZONA_BOLIVIA })
const formatoHora = new Intl.DateTimeFormat('es-BO', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
  timeZone: ZONA_BOLIVIA,
})

const ETIQUETAS = {
  id: 'ID del registro',
  usuario_id: 'ID del usuario',
  usuario_email: 'Correo del activador',
  created_at: 'Fecha de registro',
  fecha_activacion: 'Fecha de activacion',
  nombres_cliente: 'Nombres del cliente',
  apellidos_cliente: 'Apellidos del cliente',
  ci_cliente: 'CI del cliente',
  telefono_cliente: 'Telefono del cliente',
  email_cliente: 'Correo del cliente',
  plaza_activacion: 'Ciudad (plaza)',
  ciudad_activacion: 'Municipio',
  zona_activacion: 'Barrio / zona',
  zona_fuente: 'Origen del barrio',
  plaza: 'Plaza del perfil (app)',
  plaza_base_registro: 'Plaza registrada',
  tipo_activacion: 'Subtipo',
  tipo_comercio: 'Tipo de comercio',
  tamano_tienda: 'Tamano de tienda',
  foto_url: 'Fotografia',
  descargo_app: 'Descargo la app',
  cash_in: 'Cash-In',
  cash_out: 'Cash-Out',
  qr_fisico: 'QR fisico',
  p2p: 'P2P',
  hubo_error: 'Hubo error',
  descripcion_error: 'Descripcion del error',
  creditos: 'Créditos',
  remesas: 'Remesas',
}

const SECCIONES = [
  { title: 'Datos generales', keys: ['fecha_activacion', 'impulsador', 'plaza_activacion', 'ciudad_activacion', 'zona_activacion', 'zona_fuente'] },
  { title: 'Registro de origen', keys: ['plaza', 'plaza_base_registro'] },
  { title: 'Datos del cliente', keys: ['nombres_cliente', 'apellidos_cliente', 'ci_cliente', 'telefono_cliente', 'email_cliente'] },
  { title: 'Informacion de la activacion', keys: ['tipo_activacion', 'descargo_app', 'registro', 'cash_in', 'cash_out', 'p2p', 'qr_fisico', 'respaldo', 'creditos', 'remesas'] },
  { title: 'Informacion del comercio o tienda', keys: ['nombre_comercio', 'comercio', 'cliente', 'tipo_comercio', 'tamano_tienda', 'tipo_tienda', 'rubro_comercio', 'rubro_comercio_otro', 'comercio_fuera_mercado'] },
  { title: 'Evidencias y fotografias', keys: ['foto_url', 'foto_cash_in'] },
  { title: 'Ubicacion', keys: ['latitud', 'longitud', 'direccion', 'ubicacion'] },
  { title: 'Errores u observaciones', keys: ['hubo_error', 'tipo_error', 'descripcion_error', 'observaciones'] },
  { title: 'Informacion tecnica del registro', keys: ['id', 'usuario_email', 'created_at', 'updated_at'] },
]
const CLAVES_EN_SECCIONES = new Set(SECCIONES.flatMap(({ keys }) => keys))
const PRODUCTOS_SIEMPRE_VISIBLES = new Set(['creditos', 'remesas'])

/** @param {unknown} value */
export function tieneValor(value) {
  if (value === null || value === undefined) return false
  if (typeof value === 'string') return value.trim() !== ''
  if (Array.isArray(value)) return value.length > 0
  return true
}

/** @param {unknown} value */
export function esUrl(value) {
  return typeof value === 'string' && /^https?:\/\//i.test(value)
}

/** @param {any} value */
export function formatearFechaHora(value) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : formatoFechaHora.format(date)
}

/** @param {any} value */
export function formatearHora(value) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : formatoHora.format(date)
}

/** @param {any} value @param {string} key @returns {string} */
export function formatearValor(value, key) {
  if (key === 'zona_fuente') return etiquetaOrigenZona(value)
  if (typeof value === 'boolean') return value ? 'Si' : 'No'
  if (key.endsWith('_at') && value) return formatearFechaHora(value)
  if (key.includes('fecha')) {
    const fecha = normalizeText(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (fecha) return `${fecha[3]}/${fecha[2]}/${fecha[1]}`
  }
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

/** @param {Fila} fila @returns {string} */
export function clienteOComercio(fila) {
  return fila.nombre_comercio ?? fila.comercio ?? fila.cliente ??
    ([fila.nombres_cliente, fila.apellidos_cliente].filter(Boolean).join(' ') || '-')
}

/** @param {Fila} fila @returns {string} */
export function resultadoActivacion(fila) {
  return fila.hubo_error === true ? 'Con error' : fila.resultado ?? fila.estado ?? 'Registrada'
}

/** @param {string} key @param {Fila} fila @returns {string} */
function etiquetaCampo(key, fila) {
  if (key === 'foto_cash_in') return `Foto ${secondaryPhotoLabel(fila)}`
  return ETIQUETAS[key] ?? key.replace(/_/g, ' ').replace(/^./, (letra) => letra.toUpperCase())
}

/** @param {string} key @param {Fila} fila */
function valorCampo(key, fila) {
  if (key === 'ciudad_activacion') return etiquetaCiudadActivacion(fila)
  return PRODUCTOS_SIEMPRE_VISIBLES.has(key) ? fila[key] === true : fila[key]
}

/** @param {string} key @param {Fila} fila @returns {CampoDetalle} */
function crearCampo(key, fila) {
  const firmada = key === 'foto_url' || key === 'foto_cash_in' ? fila[`${key}_signed`] : ''
  return {
    key,
    label: etiquetaCampo(key, fila),
    value: valorCampo(key, fila),
    image: key.toLowerCase().includes('foto'),
    fotoUrl: firmada || (esUrl(fila[key]) ? fila[key] : ''),
  }
}

/** @param {Fila | null} fila @returns {{ title: string, fields: CampoDetalle[] }[]} */
export function seccionesDetalle(fila) {
  if (!fila) return []
  const siempreVisible = (/** @type {string} */ key) => key === 'ciudad_activacion' || PRODUCTOS_SIEMPRE_VISIBLES.has(key)
  const secciones = SECCIONES.map(({ title, keys }) => ({
    title,
    fields: keys.filter((key) => siempreVisible(key) || tieneValor(fila[key])).map((key) => crearCampo(key, fila)),
  }))
  const extras = Object.keys(fila).filter((key) => !CLAVES_EN_SECCIONES.has(key) && tieneValor(fila[key]) &&
    !(key === 'usuario_id' && tieneValor(fila.usuario_email)))
  secciones[secciones.length - 1].fields.push(...extras.map((key) => crearCampo(key, fila)))
  return secciones.filter(({ fields }) => fields.length)
}
