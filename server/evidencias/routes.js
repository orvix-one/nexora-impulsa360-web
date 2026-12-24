// @ts-check
import { noCache } from '../platform/http/errors.js'
import { sanitizeLogDetails } from '../platform/http/logs.js'
import { createRateLimiter } from '../platform/http/rateLimit.js'
import { hasTokenFormat } from '../platform/signedLinks.js'
import { resolveStorageObjectPathFromFotoUrl } from '../storagePaths.js'
import { normalizeText } from '../../shared/text.js'
import { verifyEvidenceToken } from './enlaces.js'

const EVIDENCE_LINK_TYPES = Object.freeze({ principal: 'foto_url', 'cash-in': 'foto_cash_in' })
const EVIDENCE_LINK_SIGNED_TTL_SECONDS = 300
const EVIDENCE_LINK_RATE_LIMIT = Object.freeze({
  windowMs: 60 * 1000,
  maxRequests: 60,
})

/** @param {import('express').Express} app @param {import('../dependencies.js').Dependencies} deps */
export function registrarRutasEvidencias(app, { adminSupabase, jsonError, fotoStorage, activacionesBucket, evidenceSecret }) {
  app.get('/evidencia/:activacionId/:tipo/:token', createRateLimiter(EVIDENCE_LINK_RATE_LIMIT), async (req, res) => {
    const activacionId = normalizeText(req.params.activacionId)
    const tipo = normalizeText(req.params.tipo)
    const token = normalizeText(req.params.token)
    const column = EVIDENCE_LINK_TYPES[tipo]

    if (!activacionId || !column || !hasTokenFormat(token)) {
      jsonError(res, 404, 'No encontrado.')
      return
    }

    const { data: row, error } = await adminSupabase.from('activaciones')
      .select('id,foto_url,foto_cash_in')
      .eq('id', activacionId)
      .maybeSingle()

    if (error || !row) {
      jsonError(res, 404, 'No encontrado.')
      return
    }

    const storedValue = tipo === 'principal' ? row.foto_url : row.foto_cash_in
    const objectPath = resolveStorageObjectPathFromFotoUrl(storedValue, activacionesBucket)

    if (!objectPath || !verifyEvidenceToken(evidenceSecret, activacionId, tipo, objectPath, token)) {
      jsonError(res, 404, 'No encontrado.')
      return
    }

    let signedUrl = null
    let signError = null
    try {
      signedUrl = (await fotoStorage.signMany([storedValue], EVIDENCE_LINK_SIGNED_TTL_SECONDS)).get(storedValue) ?? null
    } catch (error) {
      signError = error
    }

    if (signError || !signedUrl) {
      console.error('[admin-api] No se pudo firmar una evidencia.', sanitizeLogDetails(signError))
      jsonError(res, 500, 'No se pudo resolver la evidencia.')
      return
    }

    noCache(res)
    res.redirect(302, signedUrl)
  })
}
