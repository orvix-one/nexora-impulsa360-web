// @ts-check
export const PLAZA_DEL_MUNICIPIO = 'plaza_municipios(plaza:plaza_id(nombre))'

export const SELECT_LISTADO_ACTIVACIONES = [
  'id',
  'usuario_id',
  'created_at',
  'fecha_activacion',
  'impulsador',
  'nombres_cliente',
  'apellidos_cliente',
  'tipo_activacion',
  'ciudad_activacion',
  'zona_activacion',
  'hubo_error',
  'plaza_base_registro',
  `municipio:municipio_id(${PLAZA_DEL_MUNICIPIO})`,
].join(',')

// plaza_base_registro holds the team's plaza on rows stored before the plaza followed the municipio, so the municipio wins.
/** @param {Record<string, any>} fila */
export function plazaDeFila(fila) {
  return fila.municipio?.plaza_municipios?.plaza?.nombre || fila.plaza_base_registro || ''
}

/** @param {Record<string, any>} fila */
export function conPlaza(fila) {
  return { ...fila, plaza_activacion: plazaDeFila(fila) }
}

/** @param {Record<string, any>} fila */
export function conPlazaSinMunicipio(fila) {
  /** @type {Record<string, any>} */
  const resto = conPlaza(fila)
  delete resto.municipio
  return resto
}

/** @param {Record<string, unknown>} [query] */
export function parsearPagina(query = {}, { maxPageSize = 100, defaultPageSize = 50 } = {}) {
  const page = Math.max(1, Number.parseInt(String(query.page ?? '1'), 10) || 1)
  const pageSize = Math.min(maxPageSize, Math.max(1, Number.parseInt(String(query.pageSize ?? defaultPageSize), 10) || defaultPageSize))
  return { page, pageSize }
}
