// @ts-check
import express from 'express'
import { createGuards } from './platform/auth/guards.js'
import { createReauthentication } from './platform/auth/reauthentication.js'
import { createCors } from './platform/http/cors.js'
import { handleBodyParseError, handleUnexpectedError, jsonError } from './platform/http/errors.js'
import { createRateLimiter } from './platform/http/rateLimit.js'
import { applySecurityHeaders } from './platform/http/security.js'
import { createAdminClient, createUserClient } from './platform/supabase.js'
import { exigirAlcance } from './alcance.js'
import { readConfig } from './config.js'
import { createFotoStorage } from './fotoStorage.js'
import { resolveMovilUser, resolvePortalUser } from './portalAuth.js'
import { createR2BackupStorage, createR2Storage } from './r2.js'
import { registrarRutasActivaciones, registrarRutasPortalActivaciones } from './activaciones/routes.js'
import { registrarRutasEventos } from './eventos.js'
import { registrarRutasEvidencias } from './evidencias/routes.js'
import { registrarRutasInfraestructura } from './infraestructura/routes.js'
import { registrarRutasLugares } from './lugares.js'
import { abrirFuentePostgres } from './mantenimiento/respaldoDb.js'
import { registrarRutasMantenimiento } from './mantenimiento/routes.js'
import { registrarRutasMetricas } from './metricas/routes.js'
import { registrarRutasMovil } from './movil/routes.js'
import { registrarRutasNotificaciones } from './notificaciones/routes.js'
import { cargarOpcionesOrganizacion } from './organizacion/data.js'
import { registrarRutasOrganizacion } from './organizacion/routes.js'
import { registrarRutasPortalTerritorio, registrarRutasTerritorio } from './territorio/routes.js'
import { registrarRutasPortalUsuarios, registrarRutasUsuarios } from './usuarios/routes.js'
import { registrarRutasViajes } from './viajes.js'

/** @typedef {import('./dependencies.js').Dependencies} Dependencies */

const ADMIN_RATE_LIMIT = Object.freeze({ windowMs: 60 * 1000, maxRequests: 20 })
const REQUEST_BODY_LIMIT = '1mb'

/** @param {import('./dependencies.js').AppOptions} [options] */
export function createAdminApiApp({ env = process.env, ...overrides } = {}) {
  const { allowedOrigins, r2UploadsAllowed, ...config } = readConfig(env)
  const adminSupabase = overrides.adminSupabase ?? createAdminClient(env)
  const r2 = overrides.r2 === undefined ? createR2Storage(env) : overrides.r2

  const { authenticate, requireAdmin, authenticateMobile } = createGuards({
    resolveUser: (authorization) => resolvePortalUser(adminSupabase, authorization),
    resolveMobileUser: (authorization) => resolveMovilUser(adminSupabase, authorization),
    jsonError,
  })

  /** @type {Dependencies} */
  const deps = {
    ...config,
    adminSupabase,
    jsonError,
    authenticateMobile,
    requireAdminReauthentication: createReauthentication({ createVerificationClient: () => createAdminClient(env), jsonError }),
    // auth.uid()-based SQL helpers (e.g. puede_leer_foto_activacion_equipo) must run with the caller's JWT, not the service role.
    createUserSupabase: overrides.createUserSupabase ?? ((token) => createUserClient(env, token)),
    r2,
    r2Respaldos: overrides.r2Respaldos === undefined ? createR2BackupStorage(env) : overrides.r2Respaldos,
    r2UploadsEnabled: Boolean(r2) && r2UploadsAllowed,
    fotoStorage: createFotoStorage({ adminSupabase, bucketName: config.activacionesBucket, r2 }),
    abrirFuenteRespaldo: overrides.abrirFuenteRespaldo ?? (() => abrirFuentePostgres(env.DB_URL)),
    cargarOpcionesOrganizacion: () => cargarOpcionesOrganizacion(adminSupabase),
    metricsPageSize: overrides.metricsPageSize ?? 1000,
  }

  const app = express()
  app.set('trust proxy', true)
  app.use(applySecurityHeaders)
  app.use(createCors(allowedOrigins))
  app.use(express.json({ limit: REQUEST_BODY_LIMIT }))
  app.use(handleBodyParseError)

  app.get('/healthz', (_req, res) => { res.json({ ok: true }) })
  registrarRutasEvidencias(app, deps)
  registrarRutasMovil(app, deps)
  registrarRutasMantenimiento(app, deps)

  app.use('/portal', authenticate)
  app.use(['/portal/users', '/portal/activations', '/portal/metrics'], exigirAlcance(adminSupabase, jsonError))
  registrarRutasPortalTerritorio(app, deps)
  registrarRutasPortalUsuarios(app, deps)
  registrarRutasPortalActivaciones(app, deps)
  registrarRutasMetricas(app, deps)

  app.use('/admin', authenticate, requireAdmin, createRateLimiter(ADMIN_RATE_LIMIT, (req) => req.user.usuario_id))
  app.get('/admin/healthz', (_req, res) => { res.json({ ok: true }) })
  registrarRutasViajes(app, deps)
  registrarRutasLugares(app, deps)
  registrarRutasEventos(app, deps)
  registrarRutasTerritorio(app, deps)
  registrarRutasOrganizacion(app, deps)
  registrarRutasUsuarios(app, deps)
  registrarRutasActivaciones(app, deps)
  registrarRutasInfraestructura(app, deps)
  registrarRutasNotificaciones(app, deps)

  app.use(handleUnexpectedError)

  return app
}
