// @ts-check

/** @typedef {typeof import('../http/errors.js').jsonError} JsonError */
/** @typedef {import('../supabase.js').Db} Db */

/**
 * @param {{ createVerificationClient: () => Db, jsonError: JsonError }} deps
 * @returns {import('express').RequestHandler}
 */
export function createReauthentication({ createVerificationClient, jsonError }) {
  return async function requireReauthentication(req, res, next) {
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    if (req.body && typeof req.body === 'object') delete req.body.password
    if (!password) {
      jsonError(res, 400, 'La contraseña actual es obligatoria.')
      return
    }

    const email = String(req.user.email ?? '').trim().toLowerCase()
    if (!email) {
      jsonError(res, 401, 'No se pudo reautenticar al administrador.')
      return
    }

    const { data, error } = await createVerificationClient().auth.signInWithPassword({ email, password })
    if (error || data.user?.id !== req.user.auth_user_id) {
      jsonError(res, 401, 'Contraseña incorrecta.')
      return
    }

    next()
  }
}
