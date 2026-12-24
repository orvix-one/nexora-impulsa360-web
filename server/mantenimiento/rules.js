// @ts-check
const ARCHIVE_DEFAULT_RETENTION_DAYS = 2

/** @param {string | undefined} rawValue */
export function resolverRetencionDias(rawValue) {
  const parsed = Number.parseFloat(String(rawValue ?? ''))
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : ARCHIVE_DEFAULT_RETENTION_DAYS
}
