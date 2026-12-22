const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalizeText(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

export { containsNormalized } from '../../shared/texto.js'

export function normalizeEmail(value) {
  return normalizeText(value)
}

export function isValidEmail(value) {
  return EMAIL_REGEX.test(normalizeEmail(value))
}

export function contarRegistros(total) {
  return total === 1 ? '1 registro' : `${total} registros`
}
