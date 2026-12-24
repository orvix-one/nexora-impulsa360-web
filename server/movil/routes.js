// @ts-check
import { noCache } from '../platform/http/errors.js'
import { createRateLimiter } from '../platform/http/rateLimit.js'
import { resolveStorageLocation, toR2StoredValue } from '../storagePaths.js'
import { APP_BUILD_MINIMO, URL_TIENDA_APP } from '../versionApp.js'
import { normalizeText } from '../../shared/text.js'

const MOVIL_RATE_LIMIT = Object.freeze({
  windowMs: 60 * 1000,
  maxRequests: 120,
})
const MOVIL_PHOTO_PATH_PATTERN = /^activaciones\/([0-9a-f-]{36})\/[0-9a-f-]{36}\/(principal|cash-in)\.jpg$/
const MOVIL_PHOTO_MAX_BYTES = 6 * 1024 * 1024
const MOVIL_UPLOAD_URL_TTL_SECONDS = 15 * 60
const MOVIL_READ_URL_TTL_SECONDS = 60 * 60
const MOVIL_READ_MAX_VALUES = 20

/** @param {import('express').Express} app @param {import('../dependencies.js').Dependencies} deps */
export function registrarRutasMovil(app, { jsonError, authenticateMobile, createUserSupabase, fotoStorage, activacionesBucket, r2, r2UploadsEnabled }) {
  // Public: the app checks it before login.
  app.get('/movil/version', (_req, res) => {
    res.set('Cache-Control', 'public, max-age=300')
    res.json({ build_minimo: APP_BUILD_MINIMO, url_tienda: URL_TIENDA_APP })
  })

  app.use('/movil', authenticateMobile, createRateLimiter(MOVIL_RATE_LIMIT, (req) => req.movilUser.authUserId))

  app.post('/movil/fotos/subida', async (req, res) => {
    const objectPath = normalizeText(req.body?.path)
    const size = Number(req.body?.size)
    const match = objectPath.match(MOVIL_PHOTO_PATH_PATTERN)

    if (!match || match[1] !== req.movilUser.authUserId.toLowerCase()) {
      jsonError(res, 403, 'Ruta de foto no permitida.')
      return
    }
    if (!Number.isInteger(size) || size <= 0 || size > MOVIL_PHOTO_MAX_BYTES) {
      jsonError(res, 400, 'Tamano de foto invalido (maximo 6 MB).')
      return
    }
    if (!r2UploadsEnabled) {
      res.status(409).json({ error: 'Subida directa deshabilitada.', fallback: 'supabase' })
      return
    }

    const url = await r2.signPut(objectPath, { contentType: 'image/jpeg', contentLength: size }, MOVIL_UPLOAD_URL_TTL_SECONDS)
    noCache(res)
    res.json({
      url,
      method: 'PUT',
      headers: { 'content-type': 'image/jpeg' },
      storedValue: toR2StoredValue(objectPath),
      expiresIn: MOVIL_UPLOAD_URL_TTL_SECONDS,
    })
  })

  app.post('/movil/fotos/lectura', async (req, res) => {
    const values = req.body?.values
    if (!Array.isArray(values) || !values.length || values.length > MOVIL_READ_MAX_VALUES ||
      values.some((value) => typeof value !== 'string')) {
      jsonError(res, 400, `values debe ser una lista de 1 a ${MOVIL_READ_MAX_VALUES} textos.`)
      return
    }

    const ownPrefix = `activaciones/${req.movilUser.authUserId}/`
    let userSupabase = null
    const allowed = []
    for (const value of new Set(values)) {
      const location = resolveStorageLocation(value, activacionesBucket)
      if (!location) continue
      if (location.objectPath.startsWith(ownPrefix)) {
        allowed.push(value)
        continue
      }
      userSupabase ??= createUserSupabase(req.movilUser.token)
      const { data: canRead, error } = await userSupabase.rpc('puede_leer_foto_activacion_equipo', { p_nombre: location.objectPath })
      if (!error && canRead === true) allowed.push(value)
    }

    const signed = allowed.length ? await fotoStorage.signMany(allowed, MOVIL_READ_URL_TTL_SECONDS) : new Map()
    noCache(res)
    res.json({ urls: Object.fromEntries(values.map((value) => [value, signed.get(value) ?? null])) })
  })
}
