// @ts-check
// Express guards; who counts as a portal or mobile user is decided by the injected resolvers.

/**
 * @param {{
 *   resolveUser: (authorization: string | undefined) => Promise<any>,
 *   resolveMobileUser: (authorization: string | undefined) => Promise<any>,
 *   jsonError: (res: any, statusCode: number, message: string) => void,
 * }} deps
 */
export function createGuards({ resolveUser, resolveMobileUser, jsonError }) {
  /** @param {any} req @param {any} res @param {Function} next */
  async function authenticate(req, res, next) {
    const user = await resolveUser(req.headers.authorization)
    if (!user) { jsonError(res, 401, 'Sesion invalida o usuario sin permisos.'); return }
    req.user = user
    next()
  }

  /** @param {any} req @param {any} res @param {Function} next */
  function requireAdmin(req, res, next) {
    if (!req.user.isAdmin) { jsonError(res, 403, 'Se requiere un administrador activo.'); return }
    next()
  }

  /** @param {any} req @param {any} res @param {Function} next */
  async function authenticateMobile(req, res, next) {
    const user = await resolveMobileUser(req.headers.authorization)
    if (!user) { jsonError(res, 401, 'Sesion invalida o usuario inactivo.'); return }
    req.movilUser = user
    next()
  }

  return { authenticate, requireAdmin, authenticateMobile }
}
