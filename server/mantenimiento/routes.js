// @ts-check
import { timingSafeEqualText } from '../platform/http/security.js'
import { registrarUsoR2 } from '../r2.js'
import { normalizeText } from '../../shared/text.js'
import { archivarFotos } from './archivarFotos.js'
import { respaldarDb } from './respaldoDb.js'

const ARCHIVE_CRON_BUDGET_MS = 270 * 1000
const ARCHIVE_CRON_MAX_OBJECTS = 6000
const ARCHIVE_PAGE_SIZE = 200
const ARCHIVE_CONCURRENCY = 6

/** @param {import('express').Express} app @param {import('../dependencies.js').Dependencies} deps */
export function registrarRutasMantenimiento(app, { adminSupabase, jsonError, activacionesBucket, r2, r2Respaldos, abrirFuenteRespaldo, cronSecret, archiveRetentionDays }) {
  function requireCronSecret(req, res, next) {
    const expected = normalizeText(cronSecret)
    const provided = normalizeText(req.headers.authorization).replace(/^Bearer\s+/i, '')
    if (!expected || !provided || !timingSafeEqualText(provided, expected)) {
      jsonError(res, 401, 'No autorizado.')
      return
    }
    next()
  }

  app.get('/cron/respaldo-db', requireCronSecret, async (_req, res) => {
    if (!r2Respaldos) {
      jsonError(res, 503, 'R2 no esta configurado.')
      return
    }
    const estado = await respaldarDb({ abrirFuente: abrirFuenteRespaldo, r2: r2Respaldos })
    if (!estado.ok) console.error('[respaldo-db] fallido', estado.error)
    else console.log('[respaldo-db]', JSON.stringify(estado))
    let uso = null
    if (r2) {
      try {
        uso = await registrarUsoR2({ fotos: r2, respaldos: r2Respaldos })
      } catch (error) {
        console.error('[respaldo-db] no se pudo medir uso de R2', error instanceof Error ? error.message : error)
      }
    }
    res.status(estado.ok ? 200 : 500).json({ ...estado, uso })
  })

  app.get('/cron/archivar-fotos', requireCronSecret, async (req, res) => {
    if (!r2) {
      jsonError(res, 503, 'R2 no esta configurado.')
      return
    }

    const deadline = Date.now() + ARCHIVE_CRON_BUDGET_MS
    const antesDe = new Date(Date.now() - archiveRetentionDays * 24 * 60 * 60 * 1000)
    const total = { candidatos: 0, movidas: 0, omitidas: 0, fallidas: 0, bytes: 0, pendientesPorTiempo: 0 }
    while (Date.now() < deadline && total.movidas + total.fallidas < ARCHIVE_CRON_MAX_OBJECTS) {
      const pagina = await archivarFotos({
        adminSupabase,
        r2,
        bucketName: activacionesBucket,
        antesDe,
        limite: ARCHIVE_PAGE_SIZE,
        concurrencia: ARCHIVE_CONCURRENCY,
        deadline,
        onItem: ({ candidato, estado, motivo }) => {
          if (estado === 'fallida') console.error('[archivar-fotos] fallida', candidato.name, motivo)
        },
      })
      for (const key of Object.keys(total)) total[key] += pagina[key]
      if (!pagina.movidas) break
    }
    console.log('[archivar-fotos]', JSON.stringify(total))
    res.json({ ok: total.fallidas === 0, ...total })
  })
}
