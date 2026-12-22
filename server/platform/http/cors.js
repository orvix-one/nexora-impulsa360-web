// @ts-check
import { jsonError } from './errors.js'

/**
 * @param {unknown} rawValue Comma-separated origins; `*` wildcards allowed.
 * @param {string[]} defaults
 */
export function buildAllowedOrigins(rawValue, defaults) {
  if (typeof rawValue !== 'string' || !rawValue.trim()) {
    return defaults
  }

  return rawValue
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}

/** @param {string} value */
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** @param {string} pattern @returns {(origin: string) => boolean} */
export function buildOriginMatcher(pattern) {
  if (pattern === '*') {
    return () => true
  }

  if (!pattern.includes('*')) {
    return (origin) => origin === pattern
  }

  const matcherRegex = new RegExp(`^${escapeRegex(pattern).replace(/\\\*/g, '.*')}$`)
  return (origin) => matcherRegex.test(origin)
}

/** @param {unknown} value */
function headerFirstValue(value) {
  if (Array.isArray(value)) {
    return value[0] ?? ''
  }

  if (typeof value === 'string') {
    return value.split(',')[0].trim()
  }

  return ''
}

/** @param {any} req */
function getRequestOrigin(req) {
  const forwardedProto = headerFirstValue(req.headers['x-forwarded-proto'])
  const forwardedHost = headerFirstValue(req.headers['x-forwarded-host'])
  const host = forwardedHost || headerFirstValue(req.headers.host)

  if (!host) {
    return null
  }

  const protocol = forwardedProto || req.protocol || 'http'
  return `${protocol}://${host}`
}

/** @param {string} origin @param {any} req @param {Array<(origin: string) => boolean>} matchers */
function isOriginAllowed(origin, req, matchers) {
  if (!origin) {
    return true
  }

  if (matchers.some((matcher) => matcher(origin))) {
    return true
  }

  const requestOrigin = getRequestOrigin(req)
  return Boolean(requestOrigin && requestOrigin === origin)
}

/**
 * Same-origin requests are always allowed; other origins must match the list.
 * @param {string[]} allowedOrigins
 */
export function createCors(allowedOrigins) {
  const matchers = allowedOrigins.map(buildOriginMatcher)

  /** @param {any} req @param {any} res @param {Function} next */
  return function cors(req, res, next) {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : ''

    if (origin && !isOriginAllowed(origin, req, matchers)) {
      jsonError(res, 403, `Origin no permitido: ${origin}`)
      return
    }

    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin)
      res.setHeader('Vary', 'Origin')
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end()
      return
    }

    next()
  }
}
