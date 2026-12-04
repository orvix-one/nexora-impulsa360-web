import { aplicarAlcanceLider } from './alcanceLider.js'
import { aplicarFiltrosActivaciones } from './activacionesFiltros.js'
import { PLAZA_DEL_MUNICIPIO, conPlaza } from './activacionesListado.js'

const PAGE_SIZE = 1000

export const SELECT_EXPORTACION = [
  '*',
  `municipio:municipio_id(nombre, nombre_comun, provincia:provincia_id(departamento:departamento_id(nombre)), ${PLAZA_DEL_MUNICIPIO})`,
  'evento:evento_id(id, nombre)',
  'lugar:lugar_id(nombre)',
  'viaje:viaje_id(id, inicio, fin, municipio:municipio_id(nombre, nombre_comun))',
].join(', ')

export async function fetchActivaciones(adminSupabase, filters, alcance) {
  const rows = []
  for (let from = 0; ; from += PAGE_SIZE) {
    let query = aplicarFiltrosActivaciones(adminSupabase.from('activaciones').select(SELECT_EXPORTACION), filters)
      .order('fecha_activacion', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
    if (alcance) {
      const acotado = aplicarAlcanceLider(query, alcance)
      if (!acotado) return rows
      query = acotado
    }
    const { data, error } = await query.range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    const page = data ?? []
    rows.push(...page.map(conPlaza))
    if (page.length < PAGE_SIZE) return rows
  }
}
