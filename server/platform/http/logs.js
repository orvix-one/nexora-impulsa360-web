// @ts-check

/** @param {unknown} value */
export function redactSensitiveLogText(value) {
  return String(value)
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]')
    .replace(/https?:\/\/\S+/gi, '[url]')
    .replace(/\b\d{7,}\b/g, '[number]')
    .slice(0, 240)
}

/** @param {any} details */
export function sanitizeLogDetails(details) {
  if (!details) return null
  if (typeof details === 'string') return { message: redactSensitiveLogText(details) }
  if (typeof details === 'object') {
    return {
      name: details.name,
      message: typeof details.message === 'string' ? redactSensitiveLogText(details.message) : undefined,
      code: details.code,
      status: details.status,
    }
  }
  return { type: typeof details }
}
