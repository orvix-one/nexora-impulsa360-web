// @ts-check
import { foldText } from '../../shared/text.js'

/** @typedef {{ id: string, numero: number | string, plaza_id?: string | null, lider_actual_id?: string | null }} Equipo */

/**
 * @param {{ numero: unknown, plaza_id?: string | null }} datos
 * @param {Equipo[]} equipos
 * @param {string | null} [exceptoId] Team being edited.
 * @returns {string} Warning to show, or an empty string when the form is valid.
 */
export function validarEquipo({ numero, plaza_id }, equipos, exceptoId = null) {
  if (!Number.isSafeInteger(Number(numero)) || Number(numero) <= 0)
    return 'Número de equipo es obligatorio.'
  if (!plaza_id) return 'Plaza es obligatoria.'
  if (equipos.some((team) => Number(team.numero) === Number(numero) && team.id !== exceptoId))
    return 'Ya existe un equipo con ese número.'
  return ''
}

/**
 * @template {Equipo} E
 * @param {E[]} equipos
 * @param {{ texto?: string, plazaId?: string }} filtros
 * @param {(liderId: string | null | undefined) => string} nombreLider
 * @returns {E[]}
 */
export function filtrarEquipos(equipos, { texto = '', plazaId = '' }, nombreLider) {
  const buscado = foldText(texto).replace(/^#/, '')
  return equipos.filter(
    (team) =>
      (!plazaId || team.plaza_id === plazaId) &&
      (!buscado ||
        String(team.numero) === buscado ||
        foldText(nombreLider(team.lider_actual_id)).includes(buscado)),
  )
}
