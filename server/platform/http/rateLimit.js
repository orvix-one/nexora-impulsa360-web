// @ts-check
// In-memory counters live per serverless instance, so the limit is best-effort; a shared store (KV) would make it exact.
import { jsonError } from './errors.js'

/**
 * @param {{ windowMs: number, maxRequests: number }} limite
 * @param {(req: any) => string} [keyOf]
 */
export function createRateLimiter({ windowMs, maxRequests }, keyOf = (req) => req.ip ?? 'unknown') {
  /** @type {Map<string, { count: number, resetAt: number }>} */
  const attempts = new Map()

  /** @param {any} req @param {any} res @param {Function} next */
  return (req, res, next) => {
    const now = Date.now()
    const key = keyOf(req)
    const current = attempts.get(key)

    if (!current || current.resetAt <= now) {
      attempts.set(key, { count: 1, resetAt: now + windowMs })
      next()
      return
    }

    current.count += 1
    if (current.count > maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000))
      res.setHeader('Retry-After', String(retryAfterSeconds))
      jsonError(res, 429, 'Demasiados intentos. Intenta nuevamente mas tarde.')
      return
    }

    next()
  }
}
