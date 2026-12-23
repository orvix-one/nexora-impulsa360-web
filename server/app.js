import express from 'express'
import { createAdminClient, createUserClient } from './platform/supabase.js'
import { createGuards } from './platform/auth/guards.js'
import { hasTokenFormat } from './platform/signedLinks.js'
import { buildAllowedOrigins, createCors } from './platform/http/cors.js'
import { handleBodyParseError, jsonError, handleUnexpectedError, noCache } from './platform/http/errors.js'
import { sanitizeLogDetails } from './platform/http/logs.js'
import { createRateLimiter } from './platform/http/rateLimit.js'
import { applySecurityHeaders, timingSafeEqualText } from './platform/http/security.js'
import { parseLimit } from './platform/http/validation.js'
import { exigirAlcance } from './alcance.js'
import { resolveMovilUser, resolvePortalUser } from './portalAuth.js'
import { resolveStorageLocation, resolveStorageObjectPathFromFotoUrl, toR2StoredValue } from './storagePaths.js'
import { createR2BackupStorage, createR2Storage, R2_USO_KEY, registrarUsoR2 } from './r2.js'
import { createFotoStorage } from './fotoStorage.js'
import { archivarFotos } from './archivarFotos.js'
import { abrirFuentePostgres, respaldarDb, RESPALDO_ESTADO_KEY } from './respaldoDb.js'
import { registrarRutasViajes } from './viajes.js'
import { registrarRutasLugares } from './lugares.js'
import { registrarRutasEventos } from './eventos.js'
import { registrarRutasPortalUsuarios, registrarRutasUsuarios } from './usuarios/routes.js'
import { cargarOpcionesOrganizacion } from './organizacion/data.js'
import { registrarRutasOrganizacion } from './organizacion/routes.js'
import { registrarRutasActivaciones, registrarRutasPortalActivaciones } from './activaciones/routes.js'
import { registrarRutasMetricas } from './metricas/routes.js'
import { verifyEvidenceToken } from './evidencias/enlaces.js'
import { registrarRutasPortalTerritorio, registrarRutasTerritorio } from './territorio/routes.js'
import { APP_BUILD_MINIMO, URL_TIENDA_APP } from './versionApp.js'
import { normalizeEmail, normalizeText } from '../shared/text.js'

const REQUIRED_ENV = [
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'VITE_SUPABASE_ANON_KEY',
  'EVIDENCE_LINK_SECRET',
]
const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:5174',
]
const ADMIN_RATE_LIMIT = Object.freeze({
  windowMs: 60 * 1000,
  maxRequests: 20,
})
const REQUEST_BODY_LIMIT = '1mb'
const EVIDENCE_LINK_TYPES = Object.freeze({ principal: 'foto_url', 'cash-in': 'foto_cash_in' })
const EVIDENCE_LINK_SIGNED_TTL_SECONDS = 300
const EVIDENCE_LINK_RATE_LIMIT = Object.freeze({
  windowMs: 60 * 1000,
  maxRequests: 60,
})
const MOVIL_RATE_LIMIT = Object.freeze({
  windowMs: 60 * 1000,
  maxRequests: 120,
})
const MOVIL_PHOTO_PATH_PATTERN = /^activaciones\/([0-9a-f-]{36})\/[0-9a-f-]{36}\/(principal|cash-in)\.jpg$/
const MOVIL_PHOTO_MAX_BYTES = 6 * 1024 * 1024
const MOVIL_UPLOAD_URL_TTL_SECONDS = 15 * 60
const MOVIL_READ_URL_TTL_SECONDS = 60 * 60
const MOVIL_READ_MAX_VALUES = 20
const ARCHIVE_DEFAULT_RETENTION_DAYS = 2
const ARCHIVE_CRON_BUDGET_MS = 270 * 1000
const ARCHIVE_CRON_MAX_OBJECTS = 6000
const ARCHIVE_PAGE_SIZE = 200
const ARCHIVE_CONCURRENCY = 6

const MB = 1024 * 1024
const GB = 1024 * MB
const SUPABASE_FREE_PLAN_REFERENCE = Object.freeze({
  name: 'Supabase Free',
  api_requests: 'Unlimited API requests',
  monthly_active_users_limit: 50000,
  database_limit_bytes: 500 * MB,
  shared_ram_mb: 500,
  cpu_tier: 'shared',
  egress_limit_bytes: 5 * GB,
  cached_egress_limit_bytes: 5 * GB,
  file_storage_limit_bytes: 1 * GB,
  support: 'Community support',
})
const R2_FREE_PLAN_STORAGE_BYTES = 10 * GB
export { buildEvidencePath, buildEvidenceToken, verifyEvidenceToken } from './evidencias/enlaces.js'

export function resolvePort(rawValue) {
  const parsedPort = Number(rawValue ?? 8787)
  if (!Number.isInteger(parsedPort) || parsedPort <= 0) {
    return 8787
  }
  return parsedPort
}

function assertRequiredEnv(env) {
  for (const envName of REQUIRED_ENV) {
    if (!env[envName]) {
      throw new Error(`Falta variable de entorno requerida: ${envName}`)
    }
  }
}

function parseOptionalMegabytes(rawValue) {
  const parsed = Number.parseFloat(String(rawValue ?? ''))

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null
  }

  return Math.round(parsed * 1024 * 1024)
}

function resolveActivacionesBucket(env) {
  const adminBucket = normalizeText(env.ADMIN_STORAGE_BUCKET_ACTIVACIONES)
  if (adminBucket) {
    return adminBucket
  }

  const frontendBucket = normalizeText(env.VITE_STORAGE_BUCKET_ACTIVACIONES)
  if (frontendBucket) {
    return frontendBucket
  }

  return 'fotos-activaciones'
}

async function calculateBucketUsageBytes(adminSupabase, bucketName) {
  const { data, error } = await adminSupabase
    .rpc('get_storage_usage_bytes', { p_bucket: bucketName })
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return {
    totalBytes: Number(data?.total_bytes ?? 0),
    totalObjects: Number(data?.total_objects ?? 0),
  }
}

async function estimateDatabaseUsageFromActivaciones(
  adminSupabase,
  {
    activacionesCount = 0,
    databaseLimitBytes = null,
    sampleLimit = 240,
    overheadFactor = 1.34,
  } = {}
) {
  const normalizedCount = Number(activacionesCount)
  if (!Number.isFinite(normalizedCount) || normalizedCount <= 0) {
    return {
      sample_size: 0,
      overhead_factor: overheadFactor,
      per_activation_estimated_bytes: 0,
      estimated_database_used_bytes: 0,
      estimated_database_remaining_bytes:
        databaseLimitBytes == null ? null : Math.max(0, databaseLimitBytes),
      estimated_database_usage_percent: databaseLimitBytes == null ? null : 0,
      estimated_activaciones_capacity_total: null,
      estimated_activaciones_capacity_remaining: null,
    }
  }

  const safeSampleLimit = Math.max(40, Math.min(500, Number(sampleLimit) || 240))
  const { data: sampleRows, error: sampleErr } = await adminSupabase
    .from('activaciones')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(safeSampleLimit)

  if (sampleErr) {
    throw new Error(sampleErr.message)
  }

  const rows = sampleRows ?? []
  if (!rows.length) {
    return {
      sample_size: 0,
      overhead_factor: overheadFactor,
      per_activation_estimated_bytes: 0,
      estimated_database_used_bytes: 0,
      estimated_database_remaining_bytes:
        databaseLimitBytes == null ? null : Math.max(0, databaseLimitBytes),
      estimated_database_usage_percent: databaseLimitBytes == null ? null : 0,
      estimated_activaciones_capacity_total: null,
      estimated_activaciones_capacity_remaining: null,
    }
  }

  const totalJsonPayloadBytes = rows.reduce((accumulator, row) => {
    try {
      return accumulator + Buffer.byteLength(JSON.stringify(row), 'utf8')
    } catch {
      return accumulator
    }
  }, 0)

  const averageJsonPayloadBytes = totalJsonPayloadBytes / rows.length
  const perActivationEstimatedBytes = Math.max(1, Math.round(averageJsonPayloadBytes * overheadFactor))
  const estimatedDatabaseUsedBytes = Math.round(perActivationEstimatedBytes * normalizedCount)
  const estimatedDatabaseRemainingBytes =
    databaseLimitBytes == null
      ? null
      : Math.max(0, Math.round(databaseLimitBytes - estimatedDatabaseUsedBytes))
  const estimatedDatabaseUsagePercent =
    databaseLimitBytes == null || databaseLimitBytes <= 0
      ? null
      : Number(((estimatedDatabaseUsedBytes / databaseLimitBytes) * 100).toFixed(2))
  const estimatedActivacionesCapacityTotal =
    databaseLimitBytes == null || databaseLimitBytes <= 0
      ? null
      : Math.max(0, Math.floor(databaseLimitBytes / perActivationEstimatedBytes))
  const estimatedActivacionesCapacityRemaining =
    estimatedActivacionesCapacityTotal == null
      ? null
      : Math.max(0, estimatedActivacionesCapacityTotal - normalizedCount)

  return {
    sample_size: rows.length,
    overhead_factor: overheadFactor,
    per_activation_estimated_bytes: perActivationEstimatedBytes,
    estimated_database_used_bytes: estimatedDatabaseUsedBytes,
    estimated_database_remaining_bytes: estimatedDatabaseRemainingBytes,
    estimated_database_usage_percent: estimatedDatabaseUsagePercent,
    estimated_activaciones_capacity_total: estimatedActivacionesCapacityTotal,
    estimated_activaciones_capacity_remaining: estimatedActivacionesCapacityRemaining,
  }
}

function estimateCombinedActivationCapacity({
  activacionesCount = 0,
  activacionesWithPhotoCount = 0,
  storageObjectsCount = 0,
  storageUsedBytes = null,
  storageRemainingBytes = null,
  databaseRemainingBytes = null,
  perActivationDatabaseBytes = null,
} = {}) {
  const normalizedActivacionesCount = Math.max(0, Number(activacionesCount) || 0)
  const normalizedActivacionesWithPhotoCount = Math.max(0, Number(activacionesWithPhotoCount) || 0)
  const normalizedStorageObjectsCount = Math.max(0, Number(storageObjectsCount) || 0)
  const normalizedStorageUsedBytes = Number.isFinite(Number(storageUsedBytes))
    ? Math.max(0, Number(storageUsedBytes))
    : null
  const normalizedStorageRemainingBytes = Number.isFinite(Number(storageRemainingBytes))
    ? Math.max(0, Number(storageRemainingBytes))
    : null
  const normalizedDatabaseRemainingBytes = Number.isFinite(Number(databaseRemainingBytes))
    ? Math.max(0, Number(databaseRemainingBytes))
    : null
  const normalizedPerActivationDatabaseBytes =
    Number.isFinite(Number(perActivationDatabaseBytes)) && Number(perActivationDatabaseBytes) > 0
      ? Math.round(Number(perActivationDatabaseBytes))
      : null

  const photoSampleCount =
    normalizedActivacionesWithPhotoCount > 0
      ? normalizedActivacionesWithPhotoCount
      : normalizedStorageObjectsCount > 0
        ? normalizedStorageObjectsCount
        : 0

  const averagePhotoBytes =
    normalizedStorageUsedBytes != null && photoSampleCount > 0
      ? Math.max(1, Math.round(normalizedStorageUsedBytes / photoSampleCount))
      : null

  const remainingByDatabase =
    normalizedDatabaseRemainingBytes != null && normalizedPerActivationDatabaseBytes != null
      ? Math.max(0, Math.floor(normalizedDatabaseRemainingBytes / normalizedPerActivationDatabaseBytes))
      : null
  const remainingByStorage =
    normalizedStorageRemainingBytes != null && averagePhotoBytes != null
      ? Math.max(0, Math.floor(normalizedStorageRemainingBytes / averagePhotoBytes))
      : null

  const estimatedRemaining =
    remainingByDatabase != null && remainingByStorage != null
      ? Math.min(remainingByDatabase, remainingByStorage)
      : remainingByDatabase ?? remainingByStorage

  const limitingFactor =
    remainingByDatabase != null && remainingByStorage != null
      ? remainingByStorage <= remainingByDatabase
        ? 'storage'
        : 'database'
      : remainingByStorage != null
        ? 'storage'
        : remainingByDatabase != null
          ? 'database'
          : null

  const unavailableReasons = []
  if (averagePhotoBytes == null) {
    unavailableReasons.push('Sin muestra de fotos para calcular promedio.')
  }
  if (normalizedPerActivationDatabaseBytes == null) {
    unavailableReasons.push('Sin muestra suficiente para calcular peso de activacion en base de datos.')
  }

  const estimatedTotal =
    estimatedRemaining == null ? null : Math.max(normalizedActivacionesCount, normalizedActivacionesCount + estimatedRemaining)
  const perActivationTotalEstimatedBytes =
    normalizedPerActivationDatabaseBytes != null && averagePhotoBytes != null
      ? normalizedPerActivationDatabaseBytes + averagePhotoBytes
      : null
  const photoCoveragePercent =
    normalizedActivacionesCount > 0
      ? Number(
          (
            (Math.min(normalizedActivacionesWithPhotoCount, normalizedActivacionesCount) /
              normalizedActivacionesCount) *
            100
          ).toFixed(2)
        )
      : null

  return {
    one_photo_per_activation_assumed: true,
    activaciones_with_photo_count: normalizedActivacionesWithPhotoCount,
    photo_coverage_percent: photoCoveragePercent,
    sample_photos_count: photoSampleCount,
    average_photo_bytes: averagePhotoBytes,
    per_activation_database_estimated_bytes: normalizedPerActivationDatabaseBytes,
    per_activation_total_estimated_bytes: perActivationTotalEstimatedBytes,
    estimated_activaciones_with_photo_total: estimatedTotal,
    estimated_activaciones_with_photo_remaining: estimatedRemaining,
    estimated_remaining_by_database: remainingByDatabase,
    estimated_remaining_by_storage: remainingByStorage,
    limiting_factor: limitingFactor,
    unavailable_reason: unavailableReasons.length ? unavailableReasons.join(' ') : null,
  }
}

export function createAdminApiApp({
  env = process.env,
  adminSupabase: injectedSupabase = null,
  r2: injectedR2,
  r2Respaldos: injectedR2Respaldos,
  createUserSupabase: injectedCreateUserSupabase = null,
  abrirFuenteRespaldo = () => abrirFuentePostgres(env.DB_URL),
  metricsPageSize = 1000,
} = {}) {
  assertRequiredEnv(env)

  const activacionesBucket = resolveActivacionesBucket(env)
  const configuredStorageLimitBytes = parseOptionalMegabytes(env.ADMIN_STORAGE_LIMIT_MB)
  const configuredDatabaseLimitBytes = parseOptionalMegabytes(env.ADMIN_DATABASE_LIMIT_MB)
  const storageLimitBytes =
    configuredStorageLimitBytes ?? SUPABASE_FREE_PLAN_REFERENCE.file_storage_limit_bytes
  const databaseLimitBytes =
    configuredDatabaseLimitBytes ?? SUPABASE_FREE_PLAN_REFERENCE.database_limit_bytes
  const storageLimitSource =
    configuredStorageLimitBytes == null ? 'supabase_free_default' : 'env_admin_storage_limit_mb'
  const databaseLimitSource =
    configuredDatabaseLimitBytes == null ? 'supabase_free_default' : 'env_admin_database_limit_mb'
  const adminSupabase = injectedSupabase ?? createAdminClient(env)
  const r2 = injectedR2 === undefined ? createR2Storage(env) : injectedR2
  const r2Respaldos = injectedR2Respaldos === undefined ? createR2BackupStorage(env) : injectedR2Respaldos
  const fotoStorage = createFotoStorage({ adminSupabase, bucketName: activacionesBucket, r2 })
  const r2UploadsEnabled = Boolean(r2) && normalizeText(env.R2_UPLOADS_ENABLED).toLowerCase() !== 'false'
  const configuredRetentionDays = Number.parseFloat(String(env.FOTOS_RETENCION_SUPABASE_DIAS ?? ''))
  const archiveRetentionDays = Number.isFinite(configuredRetentionDays) && configuredRetentionDays >= 0
    ? configuredRetentionDays
    : ARCHIVE_DEFAULT_RETENTION_DAYS
  // auth.uid()-based SQL helpers (e.g. puede_leer_foto_activacion_equipo) must run with the caller's JWT, not the service role.
  const createUserSupabase = injectedCreateUserSupabase ?? ((token) => createUserClient(env, token))


  const app = express()
  app.set('trust proxy', true)

  app.use(applySecurityHeaders)

  app.use(createCors(buildAllowedOrigins(env.ADMIN_API_CORS_ORIGIN, DEFAULT_ALLOWED_ORIGINS)))

  app.use(express.json({ limit: REQUEST_BODY_LIMIT }))
  app.use(handleBodyParseError)

  const { authenticate, requireAdmin, authenticateMobile } = createGuards({
    resolveUser: (authorization) => resolvePortalUser(adminSupabase, authorization),
    resolveMobileUser: (authorization) => resolveMovilUser(adminSupabase, authorization),
    jsonError,
  })

  async function requireAdminReauthentication(req, res, next) {
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    if (req.body && typeof req.body === 'object') delete req.body.password
    if (!password) {
      jsonError(res, 400, 'La contraseña actual es obligatoria.')
      return
    }

    const authEmail = normalizeEmail(req.user.email)
    if (!authEmail) {
      jsonError(res, 401, 'No se pudo reautenticar al administrador.')
      return
    }

    const verificationClient = createAdminClient(env)
    const { data, error } = await verificationClient.auth.signInWithPassword({
      email: authEmail,
      password,
    })
    if (error || data.user?.id !== req.user.auth_user_id) {
      jsonError(res, 401, 'Contraseña incorrecta.')
      return
    }

    next()
  }

  app.get('/healthz', (_req, res) => {
    res.json({ ok: true })
  })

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

    if (!objectPath || !verifyEvidenceToken(env.EVIDENCE_LINK_SECRET, activacionId, tipo, objectPath, token)) {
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

  function requireCronSecret(req, res, next) {
    const expected = normalizeText(env.CRON_SECRET)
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

  app.use('/portal', authenticate)
  app.get('/portal/me', async (req, res) => {
    const profile = { ...req.user }
    delete profile.auth_user_id
    res.json({ profile })
  })
  registrarRutasPortalTerritorio(app, { adminSupabase, jsonError })
  app.use(['/portal/users', '/portal/activations', '/portal/metrics'], exigirAlcance(adminSupabase, jsonError))
  registrarRutasPortalUsuarios(app, { adminSupabase, jsonError })
  registrarRutasPortalActivaciones(app, { adminSupabase, jsonError, fotoStorage, activacionesBucket, evidenceSecret: env.EVIDENCE_LINK_SECRET })
  registrarRutasMetricas(app, { adminSupabase, jsonError, metricsPageSize })

  app.use('/admin', authenticate, requireAdmin, createRateLimiter(ADMIN_RATE_LIMIT, (req) => req.user.usuario_id))

  app.get('/admin/healthz', (_req, res) => {
    res.json({ ok: true })
  })

  registrarRutasViajes(app, { adminSupabase, jsonError })
  registrarRutasLugares(app, { adminSupabase, jsonError })
  registrarRutasEventos(app, { adminSupabase, jsonError })
  registrarRutasTerritorio(app, { adminSupabase, jsonError, requireAdminReauthentication })
  registrarRutasOrganizacion(app, { adminSupabase, jsonError, requireAdminReauthentication })
  registrarRutasUsuarios(app, {
    adminSupabase,
    jsonError,
    requireAdminReauthentication,
    cargarOpcionesOrganizacion: () => cargarOpcionesOrganizacion(adminSupabase),
  })
  registrarRutasActivaciones(app, {
    adminSupabase,
    jsonError,
    fotoStorage,
    activacionesBucket,
    evidenceSecret: env.EVIDENCE_LINK_SECRET,
    requireAdminReauthentication,
  })








  app.get(
    '/admin/storage/summary',
    async (_req, res) => {
      const leerJsonRespaldos = (key) => (r2Respaldos
        ? r2Respaldos.getJson(key).then((data) => ({ data }), (error) => ({ error }))
        : Promise.resolve({ data: null }))
      const [
        { count: activacionesCount, error: activacionesCountErr },
        { count: activacionesWithPhotoCount, error: activacionesWithPhotoCountErr },
        bucketUsageResult,
        usoR2Result,
        respaldoResult,
        { data: databaseSizeData, error: databaseSizeErr },
      ] = await Promise.all([
        adminSupabase.from('activaciones').select('id', { count: 'exact', head: true }),
        adminSupabase.from('activaciones').select('id', { count: 'exact', head: true }).not('foto_url', 'is', null).neq('foto_url', ''),
        calculateBucketUsageBytes(adminSupabase, activacionesBucket).then((data) => ({ data }), (error) => ({ error })),
        leerJsonRespaldos(R2_USO_KEY),
        leerJsonRespaldos(RESPALDO_ESTADO_KEY),
        adminSupabase.rpc('get_database_size_bytes'),
      ])

      if (activacionesCountErr) {
        jsonError(res, 500, 'No se pudo obtener conteo de activaciones.', activacionesCountErr.message)
        return
      }
      if (activacionesWithPhotoCountErr) {
        jsonError(res, 500, 'No se pudo obtener conteo de activaciones con foto.', activacionesWithPhotoCountErr.message)
        return
      }
      if (bucketUsageResult.error) {
        jsonError(
          res,
          500,
          'No se pudo calcular uso del bucket de fotos.',
          bucketUsageResult.error instanceof Error ? bucketUsageResult.error.message : undefined
        )
        return
      }
      const bucketUsage = bucketUsageResult.data

      const usoR2 = usoR2Result.data
      const r2Usage = usoR2?.fotos ?? null
      const respaldosBytes = usoR2?.respaldos?.totalBytes ?? null
      const r2UsageUnavailableReason = !r2 || !r2Respaldos
        ? 'R2 no esta configurado.'
        : usoR2Result.error
          ? (usoR2Result.error instanceof Error ? usoR2Result.error.message : 'No se pudo leer el uso de R2.')
          : usoR2 ? null : 'El uso se mide cada madrugada; aun no hay medicion.'
      const respaldo = respaldoResult.error
        ? { ok: false, error: respaldoResult.error instanceof Error ? respaldoResult.error.message : 'No se pudo leer el estado del respaldo.' }
        : respaldoResult.data

      let databaseSizeBytes = null
      let databaseSizeUnavailableReason = null

      if (databaseSizeErr) {
        databaseSizeUnavailableReason = databaseSizeErr.message
      } else if (typeof databaseSizeData === 'number') {
        databaseSizeBytes = databaseSizeData
      } else if (typeof databaseSizeData === 'string') {
        const parsedSize = Number(databaseSizeData)
        if (Number.isFinite(parsedSize) && parsedSize >= 0) {
          databaseSizeBytes = parsedSize
        }
      } else if (databaseSizeData && typeof databaseSizeData === 'object') {
        const candidate =
          databaseSizeData.get_database_size_bytes ??
          databaseSizeData.database_size_bytes ??
          databaseSizeData.size_bytes ??
          null
        const parsedSize = Number(candidate)
        if (Number.isFinite(parsedSize) && parsedSize >= 0) {
          databaseSizeBytes = parsedSize
        }
      }

      let estimatedDatabase = null
      let estimationUnavailableReason = null
      try {
        estimatedDatabase = await estimateDatabaseUsageFromActivaciones(adminSupabase, {
          activacionesCount: activacionesCount ?? 0,
          databaseLimitBytes,
        })
      } catch (error) {
        estimationUnavailableReason = error instanceof Error ? error.message : null
      }

      const storageRemainingBytes =
        storageLimitBytes == null ? null : Math.max(0, storageLimitBytes - bucketUsage.totalBytes)
      const storageUsagePercent =
        storageLimitBytes == null || storageLimitBytes <= 0
          ? null
          : Number(((bucketUsage.totalBytes / storageLimitBytes) * 100).toFixed(2))

      const effectiveDatabaseUsedBytes =
        databaseSizeBytes ?? estimatedDatabase?.estimated_database_used_bytes ?? null
      const databaseRemainingBytes =
        databaseLimitBytes == null || effectiveDatabaseUsedBytes == null
          ? null
          : Math.max(0, databaseLimitBytes - effectiveDatabaseUsedBytes)
      const databaseUsagePercent =
        databaseLimitBytes == null || databaseLimitBytes <= 0 || effectiveDatabaseUsedBytes == null
          ? null
          : Number(((effectiveDatabaseUsedBytes / databaseLimitBytes) * 100).toFixed(2))

      const perActivationDatabaseBytes =
        estimatedDatabase?.per_activation_estimated_bytes > 0
          ? estimatedDatabase.per_activation_estimated_bytes
          : Number(activacionesCount ?? 0) > 0 && effectiveDatabaseUsedBytes != null
            ? Math.max(1, Math.round(effectiveDatabaseUsedBytes / Number(activacionesCount ?? 0)))
            : null

      const combinedCapacityEstimation = estimateCombinedActivationCapacity({
        activacionesCount: activacionesCount ?? 0,
        activacionesWithPhotoCount: activacionesWithPhotoCount ?? 0,
        storageObjectsCount: bucketUsage.totalObjects + (r2Usage?.totalObjects ?? 0),
        storageUsedBytes: bucketUsage.totalBytes + (r2Usage?.totalBytes ?? 0),
        storageRemainingBytes: r2Usage ? Math.max(0, R2_FREE_PLAN_STORAGE_BYTES - r2Usage.totalBytes - (respaldosBytes ?? 0)) : storageRemainingBytes,
        databaseRemainingBytes,
        perActivationDatabaseBytes,
      })

      res.json({
        summary: {
          bucket: activacionesBucket,
          activaciones_count: activacionesCount ?? 0,
          activaciones_with_photo_count: activacionesWithPhotoCount ?? 0,
          storage_objects_count: bucketUsage.totalObjects,
          storage_used_bytes: bucketUsage.totalBytes,
          storage_limit_bytes: storageLimitBytes,
          storage_limit_source: storageLimitSource,
          storage_remaining_bytes: storageRemainingBytes,
          storage_usage_percent: storageUsagePercent,
          database_size_bytes: databaseSizeBytes,
          database_used_effective_bytes: effectiveDatabaseUsedBytes,
          database_limit_bytes: databaseLimitBytes,
          database_limit_source: databaseLimitSource,
          database_remaining_bytes: databaseRemainingBytes,
          database_usage_percent: databaseUsagePercent,
          database_size_source:
            databaseSizeBytes == null
              ? estimatedDatabase
                ? 'estimate:activaciones_avg_row'
                : null
              : 'rpc:get_database_size_bytes',
          database_size_unavailable_reason:
            databaseSizeBytes == null ? databaseSizeUnavailableReason : null,
          database_estimation: estimatedDatabase,
          database_estimation_unavailable_reason:
            estimatedDatabase == null ? estimationUnavailableReason : null,
          combined_capacity_estimation: combinedCapacityEstimation,
          plan_reference: SUPABASE_FREE_PLAN_REFERENCE,
          r2_bucket: r2?.bucket ?? null,
          r2_used_bytes: r2Usage?.totalBytes ?? null,
          r2_objects_count: r2Usage?.totalObjects ?? null,
          r2_limit_bytes: R2_FREE_PLAN_STORAGE_BYTES,
          r2_usage_percent: r2Usage ? Number(((r2Usage.totalBytes / R2_FREE_PLAN_STORAGE_BYTES) * 100).toFixed(2)) : null,
          r2_unavailable_reason: r2UsageUnavailableReason,
          r2_measured_at: usoR2?.medido ?? null,
          r2_backup_bytes: respaldosBytes,
          r2_uploads_enabled: r2UploadsEnabled,
          respaldo,
          archive_retention_days: archiveRetentionDays,
        },
      })
    }
  )

  app.get(
    '/admin/notifications',
    async (req, res) => {
      const limit = parseLimit(req.query?.limit, { fallback: 60, min: 1, max: 300 })

      const { data: notifications, error: notificationsErr } = await adminSupabase
        .from('notificaciones')
        .select('id, titulo, mensaje, alcance, usuario_objetivo_id, tipo_audiencia, rol_objetivo, destinatarios_total, creado_por, created_at')
        .order('created_at', { ascending: false })
        .limit(limit)

      if (notificationsErr) {
        jsonError(
          res,
          500,
          'No se pudo obtener historial de notificaciones.',
          notificationsErr.message
        )
        return
      }

      if (!notifications?.length) {
        res.json({ notifications: [] })
        return
      }

      const notificationIds = notifications.map((item) => item.id)
      const userTargetIds = [
        ...new Set(notifications.map((item) => item.usuario_objetivo_id).filter(Boolean)),
      ]

      const [{ data: recipientsRows, error: recipientsErr }, { data: usersRows, error: usersErr }] =
        await Promise.all([
          adminSupabase
            .from('notificaciones_destinatarios')
            .select('notificacion_id, leida_at')
            .in('notificacion_id', notificationIds),
          userTargetIds.length
            ? adminSupabase
                .from('activadores')
                .select('usuario_id, nombre, email')
                .in('usuario_id', userTargetIds)
            : Promise.resolve({ data: [], error: null }),
        ])

      if (recipientsErr) {
        jsonError(
          res,
          500,
          'No se pudo obtener estado de destinatarios.',
          recipientsErr.message
        )
        return
      }

      if (usersErr) {
        jsonError(
          res,
          500,
          'No se pudo obtener detalle de usuarios objetivo.',
          usersErr.message
        )
        return
      }

      const statsMap = {}
      for (const row of recipientsRows ?? []) {
        if (!statsMap[row.notificacion_id]) {
          statsMap[row.notificacion_id] = { total: 0, read: 0 }
        }
        statsMap[row.notificacion_id].total += 1
        if (row.leida_at) {
          statsMap[row.notificacion_id].read += 1
        }
      }

      const usersMap = Object.fromEntries(
        (usersRows ?? []).map((item) => [
          item.usuario_id,
          {
            usuario_id: item.usuario_id,
            nombre: item.nombre ?? null,
            email: item.email ?? null,
          },
        ])
      )

      const payload = notifications.map((item) => {
        const stats = statsMap[item.id] ?? { total: 0, read: 0 }
        return {
          id: item.id,
          titulo: item.titulo,
          mensaje: item.mensaje,
          alcance: item.alcance,
          tipo_audiencia: item.tipo_audiencia ?? (item.alcance === 'user' ? 'users' : 'all'),
          rol_objetivo: item.rol_objetivo ?? null,
          usuarioObjetivo: item.usuario_objetivo_id
            ? usersMap[item.usuario_objetivo_id] ?? {
                usuario_id: item.usuario_objetivo_id,
                nombre: null,
                email: null,
              }
            : null,
          creado_por: item.creado_por,
          created_at: item.created_at,
          destinatarios_total: item.destinatarios_total ?? stats.total,
          destinatarios_leidos: stats.read,
          destinatarios_pendientes: Math.max(0, stats.total - stats.read),
        }
      })

      res.json({ notifications: payload })
    }
  )

  app.post(
    '/admin/notifications',
    async (req, res) => {
      const rawTitle = req.body?.titulo
      const rawMessage = req.body?.mensaje
      const rawScope = req.body?.alcance
      const rawTargetUserId = req.body?.usuarioObjetivoId
      const rawAudience = req.body?.tipoAudiencia
      const targetRole = normalizeText(req.body?.rolObjetivo)
      const requestedUserIds = Array.isArray(req.body?.usuarioObjetivoIds)
        ? req.body.usuarioObjetivoIds.map(normalizeText).filter(Boolean)
        : []

      const title = normalizeText(rawTitle)
      const message = normalizeText(rawMessage)
      const audience = ['all', 'role', 'users'].includes(rawAudience)
        ? rawAudience
        : rawScope === 'user' ? 'users' : rawScope === 'all' ? 'all' : ''
      const scope = audience === 'users' ? 'user' : 'all'
      const targetUserId = normalizeText(rawTargetUserId)
      const specificUserIds = [...new Set([...requestedUserIds, ...(targetUserId ? [targetUserId] : [])])]
      const createdBy = normalizeText(req.user.email) || 'admin'

      if (title.length < 3 || title.length > 120) {
        jsonError(res, 400, 'El titulo debe tener entre 3 y 120 caracteres.')
        return
      }

      if (message.length < 3 || message.length > 2000) {
        jsonError(res, 400, 'El mensaje debe tener entre 3 y 2000 caracteres.')
        return
      }

      if (!audience) {
        jsonError(res, 400, 'Tipo de audiencia invalido.')
        return
      }
      if (audience === 'role' && !['activador', 'lider', 'facturador'].includes(targetRole)) {
        jsonError(res, 400, 'rolObjetivo invalido.')
        return
      }
      if (audience === 'users' && (!specificUserIds.length || specificUserIds.length > 500)) {
        jsonError(res, 400, 'Selecciona entre 1 y 500 usuarios especificos.')
        return
      }

      let recipients = []

      if (audience === 'all' || audience === 'role') {
        let recipientsQuery = adminSupabase.from('activadores')
          .select('usuario_id, nombre, email, rol').eq('estado', 'activo').not('usuario_id', 'is', null)
        if (audience === 'role') recipientsQuery = recipientsQuery.eq('rol', targetRole)
        const { data, error } = await recipientsQuery

        if (error) {
          jsonError(res, 500, 'No se pudo obtener lista de destinatarios.', error.message)
          return
        }

        const dedupedRecipients = new Map()
        for (const item of data ?? []) {
          if (item?.usuario_id && !dedupedRecipients.has(item.usuario_id)) {
            dedupedRecipients.set(item.usuario_id, item)
          }
        }

        recipients = [...dedupedRecipients.values()]
      } else {
        const { data, error } = await adminSupabase
          .from('activadores')
          .select('usuario_id, nombre, email, rol')
          .in('usuario_id', specificUserIds)
          .eq('estado', 'activo')

        if (error) {
          jsonError(res, 500, 'No se pudo validar el usuario objetivo.', error.message)
          return
        }

        recipients = [...new Map((data ?? []).filter((item) => item?.usuario_id).map((item) => [item.usuario_id, item])).values()]
      }

      if (!recipients.length) {
        jsonError(res, 400, 'No hay destinatarios disponibles para este envio.')
        return
      }

      const notificationPayload = {
        titulo: title,
        mensaje: message,
        alcance: scope,
        usuario_objetivo_id: audience === 'users' && specificUserIds.length === 1 ? specificUserIds[0] : null,
        tipo_audiencia: audience,
        rol_objetivo: audience === 'role' ? targetRole : null,
        destinatarios_total: recipients.length,
        creado_por: createdBy,
      }

      const { data: insertedNotification, error: insertNotificationErr } = await adminSupabase
        .from('notificaciones')
        .insert(notificationPayload)
        .select('id, titulo, mensaje, alcance, usuario_objetivo_id, tipo_audiencia, rol_objetivo, destinatarios_total, creado_por, created_at')
        .single()

      if (insertNotificationErr || !insertedNotification?.id) {
        jsonError(
          res,
          500,
          'No se pudo registrar la notificacion.',
          insertNotificationErr?.message
        )
        return
      }

      const recipientsPayload = recipients.map((item) => ({
        notificacion_id: insertedNotification.id,
        usuario_id: item.usuario_id,
      }))

      const { error: insertRecipientsErr } = await adminSupabase
        .from('notificaciones_destinatarios')
        .insert(recipientsPayload)

      if (insertRecipientsErr) {
        await adminSupabase
          .from('notificaciones')
          .delete()
          .eq('id', insertedNotification.id)

        jsonError(
          res,
          500,
          'No se pudo registrar destinatarios de la notificacion.',
          insertRecipientsErr.message
        )
        return
      }

      res.status(201).json({
        notification: {
          id: insertedNotification.id,
          titulo: insertedNotification.titulo,
          mensaje: insertedNotification.mensaje,
          alcance: insertedNotification.alcance,
          tipo_audiencia: audience,
          rol_objetivo: audience === 'role' ? targetRole : null,
          usuarioObjetivo:
            audience === 'users' && specificUserIds.length === 1
              ? {
                  usuario_id: specificUserIds[0],
                  nombre: recipients[0]?.nombre ?? null,
                  email: recipients[0]?.email ?? null,
                }
              : null,
          creado_por: insertedNotification.creado_por,
          created_at: insertedNotification.created_at,
          destinatarios_total: recipientsPayload.length,
          destinatarios_leidos: 0,
          destinatarios_pendientes: recipientsPayload.length,
        },
      })
    }
  )

  app.use(handleUnexpectedError)

  return app
}
