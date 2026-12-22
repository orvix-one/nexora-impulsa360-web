// @ts-check
import crypto from 'node:crypto'
import { sanitizeLogDetails } from './logs.js'

/** @param {any} res */
export function noCache(res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0')
  res.setHeader('CDN-Cache-Control', 'no-store')
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store')
}

/**
 * 5xx responses hide the message and return a requestId; details only go to the log, redacted.
 * @param {any} res
 * @param {number} statusCode
 * @param {string} message
 * @param {unknown} [details]
 */
export function jsonError(res, statusCode, message, details) {
  if (details) {
    console.error('[admin-api] Detalle interno:', sanitizeLogDetails(details))
  }

  /** @type {{ error: string, requestId?: string }} */
  const payload = { error: statusCode >= 500 ? 'Error interno del servidor.' : message }
  if (statusCode >= 500) {
    payload.requestId = crypto.randomUUID()
  }
  res.status(statusCode).json(payload)
}

/** @param {any} error @param {any} _req @param {any} res @param {Function} next */
export function handleBodyParseError(error, _req, res, next) {
  if (!error) {
    next()
    return
  }

  const statusCode = error.type === 'entity.too.large' ? 413 : 400
  jsonError(
    res,
    statusCode,
    statusCode === 413 ? 'El cuerpo de la solicitud excede el limite permitido.' : 'Solicitud invalida.',
    error.message
  )
}

/** @param {any} error @param {any} _req @param {any} res @param {Function} _next */
export function handleUnexpectedError(error, _req, res, _next) {
  console.error('[admin-api] Error no controlado:', sanitizeLogDetails(error))

  if (res.headersSent) {
    return
  }

  jsonError(res, 500, 'Error interno del servidor.')
}
