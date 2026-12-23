// @ts-check
// Evidence links: HMAC-signed paths that open one activation photo without a session, used by exports and reports.
import { sign, verify } from '../platform/signedLinks.js'
import { resolveStorageObjectPathFromFotoUrl } from '../storagePaths.js'

export function buildEvidenceToken(secret, activacionId, tipo, objectPath) {
  return sign(secret, activacionId, tipo, objectPath)
}

export function buildEvidencePath(activacionId, tipo, token) {
  return `/evidencia/${activacionId}/${tipo}/${token}`
}

export function verifyEvidenceToken(secret, activacionId, tipo, objectPath, token) {
  return verify(secret, token, activacionId, tipo, objectPath)
}

export function buildEvidenceLinkPath(secret, row, tipo, bucketName) {
  if (!secret || !row?.id) {
    return null
  }

  const storedValue = tipo === 'principal' ? row.foto_url : row.foto_cash_in
  const objectPath = resolveStorageObjectPathFromFotoUrl(storedValue, bucketName)

  if (!objectPath) {
    return null
  }

  return buildEvidencePath(row.id, tipo, buildEvidenceToken(secret, row.id, tipo, objectPath))
}
