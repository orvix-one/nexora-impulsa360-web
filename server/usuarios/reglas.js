// @ts-check
// Pure user rules: role selection, allowed states and the access flag shown to admins.
import { normalizeText } from '../../shared/text.js'

export const ROLES_PERMITIDOS = new Set(['activador', 'lider', 'facturador', 'administrador', 'banco'])
export const PRIORIDAD_ROLES = ['administrador', 'lider', 'banco', 'facturador', 'activador']

/**
 * @param {any} body
 * @param {string[]} [previousRoles]
 * @param {string | null} [previousRol]
 * @returns {{ roles: string[], rol: string }}
 */
export function resolverRoles(body, previousRoles = [], previousRol = null) {
  const explicitRoles = Object.prototype.hasOwnProperty.call(body ?? {}, 'roles')
  const requestedRol = normalizeText(body?.rol)
  if (requestedRol && !ROLES_PERMITIDOS.has(requestedRol)) throw new Error('rol invalido.')
  if (explicitRoles && (!Array.isArray(body.roles) || !body.roles.length ||
    body.roles.some((rol) => typeof rol !== 'string' || !ROLES_PERMITIDOS.has(rol)))) {
    throw new Error('roles debe contener al menos un rol valido.')
  }
  const roles = explicitRoles ? [...new Set(body.roles)] : [...new Set([
    ...(previousRoles.length ? previousRoles : previousRol ? [previousRol] : [])
      .filter((rol) => !requestedRol || requestedRol === previousRol || rol !== previousRol),
    ...(requestedRol ? [requestedRol] : []),
  ])]
  if (!roles.length) roles.push('activador')
  if (requestedRol && !roles.includes(requestedRol)) throw new Error('rol debe pertenecer a roles.')
  return { roles, rol: requestedRol || (roles.includes(previousRol) ? previousRol : PRIORIDAD_ROLES.find((rol) => roles.includes(rol))) }
}
export const ESTADOS_PERMITIDOS = new Set(['activo', 'inhabilitado'])

/**
 * @param {{ equipos: { id: string, activo: boolean }[] }} options
 * @param {unknown[]} ids
 * @returns {string[] | null} Null when any id is unknown or inactive.
 */
export function equiposActivosONull(options, ids) {
  const unique = [...new Set(ids.map(normalizeText).filter(Boolean))]
  const valid = options.equipos.filter((team) => unique.includes(team.id) && team.activo)
  return valid.length === unique.length ? unique : null
}

/** @param {{ auth_user_id?: string | null }[]} users */
export function conMarcaDeAcceso(users) {
  return (users ?? []).map(({ auth_user_id, ...rest }) => ({ ...rest, tiene_acceso: auth_user_id != null }))
}
