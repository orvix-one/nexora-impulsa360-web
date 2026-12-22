// @ts-check
// HMAC-SHA256 tokens that bind a link to its parts, so a link cannot be reused for another resource.
import crypto from 'node:crypto'
import { timingSafeEqualText } from './http/security.js'

const TOKEN_PATTERN = /^[0-9a-f]{64}$/

/** @param {unknown} token */
export function hasTokenFormat(token) {
  return TOKEN_PATTERN.test(String(token ?? ''))
}

/** @param {unknown} secret @param {...unknown} parts */
export function sign(secret, ...parts) {
  return crypto.createHmac('sha256', String(secret)).update(parts.join('|'), 'utf8').digest('hex')
}

/** @param {unknown} secret @param {unknown} token @param {...unknown} parts */
export function verify(secret, token, ...parts) {
  return hasTokenFormat(token) && timingSafeEqualText(String(token), sign(secret, ...parts))
}
