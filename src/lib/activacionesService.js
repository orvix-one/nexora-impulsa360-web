import { apiRequest } from './api'

export async function fetchMetricasActivaciones() {
  const payload = await apiRequest('/portal/metrics/activations')
  return payload.activations ?? []
}

const CLAVES_FILTRO = ['plaza', 'municipio', 'impulsador', 'fechaDesde', 'fechaHasta']

function filtrosAQuery(filtros = {}) {
  const params = new URLSearchParams()
  for (const clave of CLAVES_FILTRO) if (filtros[clave]) params.set(clave, String(filtros[clave]))
  return params
}

export async function fetchActivacionesPagina({ page = 1, pageSize = 50, filtros } = {}) {
  const params = filtrosAQuery(filtros)
  params.set('page', String(page))
  params.set('pageSize', String(pageSize))
  const payload = await apiRequest(`/portal/activations/page?${params}`)
  return { activations: payload.activations ?? [], total: payload.total ?? 0 }
}

export async function fetchActivacionDetalle(id) {
  const payload = await apiRequest(`/portal/activations/${encodeURIComponent(id)}`)
  return payload.activation
}

export async function fetchActivacionesExportacion(filtros) {
  const payload = await apiRequest(`/portal/activations/export-rows?${filtrosAQuery(filtros)}`)
  return payload.activations ?? []
}

export async function fetchTerritorio() {
  const [{ plazas }, { municipios }] = await Promise.all([apiRequest('/portal/plazas'), apiRequest('/portal/municipios')])
  return { plazas: plazas ?? [], municipios: municipios ?? [] }
}

const rutaAdmin = (id) => `/admin/activaciones/${encodeURIComponent(id)}`

export async function actualizarActivacion(id, { cambios, motivo, categoria }) {
  const payload = await apiRequest(rutaAdmin(id), {
    method: 'PATCH',
    body: { changes: cambios, motivoEdicion: motivo.trim(), categoriaActivacion: categoria },
  })
  return payload.activation
}

export function reemplazarFotoActivacion(id, tipo, archivo) {
  return apiRequest(`${rutaAdmin(id)}/fotos/${tipo}`, {
    method: 'PUT',
    headers: { 'Content-Type': archivo.type },
    body: archivo,
  })
}

export function eliminarActivacion(id, password) {
  return apiRequest(rutaAdmin(id), { method: 'DELETE', body: { password } })
}
