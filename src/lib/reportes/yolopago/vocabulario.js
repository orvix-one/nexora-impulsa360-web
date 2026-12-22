// @ts-check
// YoloPago's Google-Form wording for our internal activation codes. Unknown codes fall through as-is so nothing is silently blank.
import { inferActivationCategory } from '../../../../shared/activationEditing.js'

export const ETIQUETA_MERCADOS = 'Mercados'
export const ETIQUETA_TIENDAS = 'Tiendas de barrio (Santa Cruz, La Paz, El Alto)'

const TIPO_ACTIVACION = {
  comercio: 'Comercio',
  reactivacion_comercio: 'Reactivación Comercio',
  reactivacion: 'Reactivación Comercio',
  transeunte: 'Transeunte',
  reactivacion_transeunte: 'Reactivación Transeunte',
  reimpresion_qr: 'Reimpresion QR',
  no_habilitado: 'No Habilitado',
  limbo: 'Limbo (Configuración de Cuenta)',
  cliente_antiguo: 'Cliente Antiguo',
}

const clave = (valor) => String(valor ?? '').trim().toLowerCase()
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s-]+/g, '_')

/** @param {Record<string, any>} activacion */
export function esTiendaBarrio(activacion) {
  return inferActivationCategory(activacion) === 'tienda_barrio'
}

/** @param {Record<string, any>} activacion */
export function etiquetaTipoActivacionGeneral(activacion) {
  return esTiendaBarrio(activacion) ? ETIQUETA_TIENDAS : ETIQUETA_MERCADOS
}

/** @param {unknown} tipoActivacion */
export function etiquetaSubtipo(tipoActivacion) {
  const original = String(tipoActivacion ?? '').trim()
  if (!original) return ''
  return TIPO_ACTIVACION[clave(original)] ?? original
}

// The bank's "Ciudad de la activación" is the plaza, not the municipio where the GPS point falls.
/** @param {Record<string, any>} activacion */
export function etiquetaCiudad(activacion) {
  return String(activacion.plaza_activacion ?? '').trim()
}

export const TIPOS_ACTIVACION_CONOCIDOS = Object.keys(TIPO_ACTIVACION)
