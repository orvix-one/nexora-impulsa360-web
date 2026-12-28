// @ts-check
import {
  inferActivationCategory,
  normalizeActivationClassification,
  validateActivationEdit,
  validateActivationTextLengths,
} from '../../../shared/activationEditing.js'
import { isValidEmail, normalizeEmail } from '../../../shared/text.js'
import { tieneValor } from './detalle.js'

/** @typedef {Record<string, any>} Fila */
/** @typedef {Record<string, any>} Formulario */

const COLUMNAS_NOMBRE_COMERCIAL = ['nombre_comercio', 'comercio', 'cliente']
const CAMPOS_TEXTO = [
  'nombres_cliente', 'apellidos_cliente', 'ci_cliente', 'telefono_cliente', 'email_cliente',
  'zona_activacion', 'observaciones', 'tipo_error', 'descripcion_error',
]
const CAMPOS_BOOLEANOS = ['descargo_app', 'registro', 'cash_in', 'cash_out', 'p2p', 'qr_fisico', 'respaldo', 'creditos', 'remesas', 'hubo_error']
const CAMPOS_CLASIFICACION = [
  'tipo_activacion', 'tamano_tienda', 'tipo_tienda', 'tipo_comercio',
  'rubro_comercio', 'rubro_comercio_otro', 'comercio_fuera_mercado',
]
const TELEFONO_VALIDO = /^\+?[0-9\s()-]{6,20}$/
const FOTO_MAX_BYTES = 10 * 1024 * 1024
export const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp']

/** @param {Fila | null | undefined} fila @returns {string | null} */
export function columnaNombreComercial(fila) {
  return COLUMNAS_NOMBRE_COMERCIAL.find((key) => tieneValor(fila?.[key])) ??
    COLUMNAS_NOMBRE_COMERCIAL.find((key) => key in (fila ?? {})) ?? null
}

/** @param {Fila | null | undefined} fila @returns {string | null} */
export function columnaResultado(fila) {
  return ['resultado', 'estado'].find((key) => key in (fila ?? {})) ?? null
}

/** @param {Fila} fila @returns {Formulario} */
export function crearFormulario(fila) {
  const nombreComercial = columnaNombreComercial(fila)
  const resultado = columnaResultado(fila)
  return {
    ...Object.fromEntries(CAMPOS_TEXTO.map((key) => [key, fila[key] ?? ''])),
    ...Object.fromEntries(CAMPOS_BOOLEANOS.map((key) => [key, fila[key] === true])),
    nombre_comercial: nombreComercial ? fila[nombreComercial] ?? '' : '',
    plaza: fila['ciudad_activacion' in fila ? 'ciudad_activacion' : 'plaza'] ?? '',
    tipo_grupo: inferActivationCategory(fila),
    tipo_activacion: fila.tipo_activacion ?? '',
    resultado: resultado ? fila[resultado] ?? '' : '',
    tamano_tienda: fila.tamano_tienda ?? fila.tipo_tienda ?? '',
    tipo_tienda: fila.tipo_tienda ?? null,
    tipo_comercio: fila.tipo_comercio ?? null,
    rubro_comercio: fila.rubro_comercio ?? '',
    rubro_comercio_otro: fila.rubro_comercio_otro ?? '',
    comercio_fuera_mercado: typeof fila.comercio_fuera_mercado === 'boolean' ? fila.comercio_fuera_mercado : null,
  }
}

/** @param {Formulario} formulario @param {string} motivo @param {Fila} fila @returns {string | null} */
export function validarEdicion(formulario, motivo, fila) {
  const error = validateActivationEdit(formulario, motivo, fila) || validateActivationTextLengths(formulario)
  if (error) return error
  if (formulario.email_cliente && !isValidEmail(normalizeEmail(formulario.email_cliente))) return 'Ingresa un correo valido.'
  if (formulario.telefono_cliente && !TELEFONO_VALIDO.test(formulario.telefono_cliente.trim())) return 'Ingresa un telefono valido.'
  if (formulario.hubo_error && !formulario.tipo_error) return 'Selecciona el tipo de error.'
  if (formulario.hubo_error && formulario.tipo_error === 'Otro' && !formulario.descripcion_error.trim()) return 'Describe el error.'
  return null
}

/** @param {Formulario} formulario @param {Formulario} inicial @param {Fila} fila @returns {Record<string, any>} */
export function construirCambios(formulario, inicial, fila) {
  /** @type {Formulario} */
  const actual = normalizeActivationClassification(formulario, fila)
  /** @type {Formulario} */
  const previo = normalizeActivationClassification(inicial, fila)
  const cambioTamano = actual.tamano_tienda !== previo.tamano_tienda
  if (actual.tipo_grupo === 'tienda_barrio' && cambioTamano) actual.tipo_tienda = actual.tamano_tienda

  const cambio = (/** @type {string} */ key) => actual[key] !== previo[key]
  /** @type {Record<string, any>} */
  const cambios = {}
  for (const key of [...CAMPOS_TEXTO, ...CAMPOS_BOOLEANOS]) if (cambio(key)) cambios[key] = actual[key]

  const nombreComercial = columnaNombreComercial(fila)
  if (nombreComercial && cambio('nombre_comercial')) cambios[nombreComercial] = actual.nombre_comercial
  const resultado = columnaResultado(fila)
  if (resultado && cambio('resultado')) cambios[resultado] = actual.resultado

  if (cambio('tipo_grupo') || CAMPOS_CLASIFICACION.some(cambio)) {
    for (const key of CAMPOS_CLASIFICACION) cambios[key] = actual[key]
    if (!cambioTamano) {
      delete cambios.tipo_tienda
      delete cambios.tamano_tienda
    }
  }
  return cambios
}

/** @param {{ type: string, size: number }} archivo @returns {string | null} */
export function validarFoto(archivo) {
  if (!TIPOS_FOTO.includes(archivo.type)) return 'La foto debe ser JPEG, PNG o WebP.'
  return archivo.size > FOTO_MAX_BYTES ? 'La foto no puede superar 10 MB.' : null
}
