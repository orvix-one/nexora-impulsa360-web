// @ts-check

/** @param {unknown} value */
export function normalizeText(value) {
  return typeof value === 'string' ? value.trim() : ''
}

/** @param {unknown} value */
function sinTildes(value) {
  return normalizeText(value).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

/**
 * Case- and accent-insensitive substring match; an empty query matches everything.
 * @param {unknown} value
 * @param {unknown} query
 */
export function containsNormalized(value, query) {
  const normalizedQuery = sinTildes(query)
  if (!normalizedQuery) {
    return true
  }

  return sinTildes(value).includes(normalizedQuery)
}
