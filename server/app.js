import express from 'express'
import { createAdminClient, createUserClient } from './platform/supabase.js'
import { createGuards } from './platform/auth/guards.js'
import { buildAllowedOrigins, createCors } from './platform/http/cors.js'
import { handleBodyParseError, jsonError, handleUnexpectedError } from './platform/http/errors.js'
import { createRateLimiter } from './platform/http/rateLimit.js'
import { applySecurityHeaders } from './platform/http/security.js'
import { exigirAlcance } from './alcance.js'
import { resolveMovilUser, resolvePortalUser } from './portalAuth.js'
import { createR2BackupStorage, createR2Storage } from './r2.js'
import { createFotoStorage } from './fotoStorage.js'
import { abrirFuentePostgres } from './mantenimiento/respaldoDb.js'
import { registrarRutasMantenimiento } from './mantenimiento/routes.js'
import { resolverRetencionDias } from './mantenimiento/rules.js'
import { registrarRutasInfraestructura } from './infraestructura/routes.js'
import { registrarRutasNotificaciones } from './notificaciones/routes.js'
import { registrarRutasViajes } from './viajes.js'
import { registrarRutasLugares } from './lugares.js'
import { registrarRutasEventos } from './eventos.js'
import { registrarRutasPortalUsuarios, registrarRutasUsuarios } from './usuarios/routes.js'
import { cargarOpcionesOrganizacion } from './organizacion/data.js'
import { registrarRutasOrganizacion } from './organizacion/routes.js'
import { registrarRutasActivaciones, registrarRutasPortalActivaciones } from './activaciones/routes.js'
import { registrarRutasMetricas } from './metricas/routes.js'
import { registrarRutasEvidencias } from './evidencias/routes.js'
import { registrarRutasMovil } from './movil/routes.js'
import { registrarRutasPortalTerritorio, registrarRutasTerritorio } from './territorio/routes.js'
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
  const adminSupabase = injectedSupabase ?? createAdminClient(env)
  const r2 = injectedR2 === undefined ? createR2Storage(env) : injectedR2
  const r2Respaldos = injectedR2Respaldos === undefined ? createR2BackupStorage(env) : injectedR2Respaldos
  const fotoStorage = createFotoStorage({ adminSupabase, bucketName: activacionesBucket, r2 })
  const r2UploadsEnabled = Boolean(r2) && normalizeText(env.R2_UPLOADS_ENABLED).toLowerCase() !== 'false'
  const archiveRetentionDays = resolverRetencionDias(env.FOTOS_RETENCION_SUPABASE_DIAS)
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

  registrarRutasEvidencias(app, { adminSupabase, jsonError, fotoStorage, activacionesBucket, evidenceSecret: env.EVIDENCE_LINK_SECRET })
  registrarRutasMovil(app, { jsonError, authenticateMobile, createUserSupabase, fotoStorage, activacionesBucket, r2, r2UploadsEnabled })

  registrarRutasMantenimiento(app, {
    adminSupabase,
    jsonError,
    activacionesBucket,
    r2,
    r2Respaldos,
    abrirFuenteRespaldo,
    cronSecret: env.CRON_SECRET,
    archiveRetentionDays,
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
  registrarRutasInfraestructura(app, {
    adminSupabase,
    jsonError,
    activacionesBucket,
    r2,
    r2Respaldos,
    r2UploadsEnabled,
    storageLimitMb: env.ADMIN_STORAGE_LIMIT_MB,
    databaseLimitMb: env.ADMIN_DATABASE_LIMIT_MB,
    archiveRetentionDays,
  })
  registrarRutasNotificaciones(app, { adminSupabase, jsonError })

  app.use(handleUnexpectedError)

  return app
}
