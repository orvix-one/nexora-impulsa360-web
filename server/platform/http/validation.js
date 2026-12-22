// @ts-check

/**
 * @param {unknown} value
 * @param {{ fallback?: number, min?: number, max?: number }} [opciones]
 */
export function parseLimit(value, { fallback = 50, min = 1, max = 200 } = {}) {
  const parsed = Number.parseInt(String(value ?? ''), 10)

  if (!Number.isInteger(parsed)) {
    return fallback
  }

  return Math.min(max, Math.max(min, parsed))
}

/** @param {unknown} value */
export function isStrongPassword(value) {
  return typeof value === 'string' && value.length >= 10 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value)
}
