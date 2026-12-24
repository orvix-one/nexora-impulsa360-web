// @ts-check
import { buildAllowedOrigins } from './platform/http/cors.js'
import { resolverRetencionDias } from './mantenimiento/rules.js'
import { normalizeText } from '../shared/text.js'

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
const DEFAULT_PORT = 8787
const DEFAULT_ACTIVACIONES_BUCKET = 'fotos-activaciones'

/** @param {string | undefined} rawValue */
export function resolvePort(rawValue) {
  const parsedPort = Number(rawValue ?? DEFAULT_PORT)
  return Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : DEFAULT_PORT
}

/** @param {NodeJS.ProcessEnv} env */
export function readConfig(env) {
  for (const envName of REQUIRED_ENV) {
    if (!env[envName]) throw new Error(`Falta variable de entorno requerida: ${envName}`)
  }

  return {
    allowedOrigins: buildAllowedOrigins(env.ADMIN_API_CORS_ORIGIN, DEFAULT_ALLOWED_ORIGINS),
    activacionesBucket: normalizeText(env.ADMIN_STORAGE_BUCKET_ACTIVACIONES) ||
      normalizeText(env.VITE_STORAGE_BUCKET_ACTIVACIONES) ||
      DEFAULT_ACTIVACIONES_BUCKET,
    evidenceSecret: env.EVIDENCE_LINK_SECRET,
    cronSecret: env.CRON_SECRET,
    r2UploadsAllowed: normalizeText(env.R2_UPLOADS_ENABLED).toLowerCase() !== 'false',
    archiveRetentionDays: resolverRetencionDias(env.FOTOS_RETENCION_SUPABASE_DIAS),
    storageLimitMb: env.ADMIN_STORAGE_LIMIT_MB,
    databaseLimitMb: env.ADMIN_DATABASE_LIMIT_MB,
  }
}
