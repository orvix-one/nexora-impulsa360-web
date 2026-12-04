// @ts-check
import { normalizarPlazaClave } from './plazas.js'

/** @typedef {{ id: number, nombre: string, departamento: string | null, plaza_id: string | null }} MunicipioCatalogo */

// Datalist options carry text, so a name shared by two municipios gets its departamento to stay unambiguous.
/**
 * @param {MunicipioCatalogo[]} municipios
 * @param {string} plazaId
 * @returns {{ id: number, etiqueta: string }[]}
 */
export function opcionesMunicipio(municipios, plazaId) {
  const visibles = plazaId ? municipios.filter((m) => m.plaza_id === plazaId) : municipios
  const repeticiones = new Map()
  for (const m of visibles) repeticiones.set(normalizarPlazaClave(m.nombre), (repeticiones.get(normalizarPlazaClave(m.nombre)) ?? 0) + 1)
  return visibles
    .map((m) => ({
      id: m.id,
      etiqueta: repeticiones.get(normalizarPlazaClave(m.nombre)) > 1 && m.departamento ? `${m.nombre} (${m.departamento})` : m.nombre,
    }))
    .sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, 'es'))
}

/** @param {{ id: number, etiqueta: string }[]} opciones @param {string} texto */
export function municipioPorEtiqueta(opciones, texto) {
  const clave = normalizarPlazaClave(texto)
  if (!clave) return null
  return opciones.find((opcion) => normalizarPlazaClave(opcion.etiqueta) === clave)?.id ?? null
}
