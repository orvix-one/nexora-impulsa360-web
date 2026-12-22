// @ts-check

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** @param {unknown} value @returns {value is string} */
export function esUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value)
}
