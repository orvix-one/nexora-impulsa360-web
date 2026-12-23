// @ts-check
import express from 'express'
import { jsonError } from '../platform/http/errors.js'
import { buildEvidenceLinkPath } from '../evidencias/enlaces.js'

export const ACTIVATION_PHOTO_TYPES = Object.freeze({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
})
export const ACTIVATION_PHOTO_MAX_BYTES = 10 * 1024 * 1024
const PHOTO_SIGNED_TTL_SECONDS = 60 * 60

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function parseActivationPhotoBody(req, res, next) {
  express.raw({ type: () => true, limit: ACTIVATION_PHOTO_MAX_BYTES })(req, res, (error) => {
    if (!error) {
      next()
      return
    }
    if (error?.type === 'entity.too.large') {
      jsonError(res, 413, 'La foto excede el limite de 10 MB.')
      return
    }
    jsonError(res, 400, 'No se pudo procesar la foto enviada.')
  })
}

export function isValidActivationPhotoBuffer(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) return false
  if (mimeType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  }
  if (mimeType === 'image/png') {
    return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  }
  if (mimeType === 'image/webp') {
    return buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  }
  return false
}

export async function attachActivationSignedPhotos(fotoStorage, bucketName, rows, evidenceSecret = null) {
  const signed = await fotoStorage.signMany(rows.flatMap((row) => [row.foto_url, row.foto_cash_in]), PHOTO_SIGNED_TTL_SECONDS)
  return rows.map((row) => ({
    ...row,
    foto_url_signed: signed.get(row.foto_url) ?? null,
    foto_cash_in_signed: signed.get(row.foto_cash_in) ?? null,
    foto_url_evidencia: buildEvidenceLinkPath(evidenceSecret, row, 'principal', bucketName),
    foto_cash_in_evidencia: buildEvidenceLinkPath(evidenceSecret, row, 'cash-in', bucketName),
  }))
}
