// @ts-check

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** @param {unknown} value */
export function normalizeText(value) {
  return typeof value === 'string' ? value.trim() : ''
}

/** @param {unknown} value */
export function normalizeNullableText(value) {
  return normalizeText(value) || null
}

/** @param {unknown} value */
export function normalizeEmail(value) {
  return normalizeText(value).toLowerCase()
}

/** @param {unknown} value */
export function isValidEmail(value) {
  return EMAIL_REGEX.test(normalizeEmail(value))
}

/**
 * Lowercase without accents, for case- and accent-insensitive comparison.
 * @param {unknown} value
 */
export function foldText(value) {
  return normalizeText(value).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

/**
 * Case- and accent-insensitive substring match; an empty query matches everything.
 * @param {unknown} value
 * @param {unknown} query
 */
export function containsNormalized(value, query) {
  const normalizedQuery = foldText(query)
  if (!normalizedQuery) {
    return true
  }

  return foldText(value).includes(normalizedQuery)
}

/** @param {number} total */
export function contarRegistros(total) {
  return total === 1 ? '1 registro' : `${total} registros`
}
