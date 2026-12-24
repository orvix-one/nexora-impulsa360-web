import type { RequestHandler } from 'express'
import type { createFotoStorage } from './fotoStorage.js'
import type { cargarOpcionesOrganizacion } from './organizacion/data.js'
import type { abrirFuentePostgres } from './mantenimiento/respaldoDb.js'
import type { jsonError } from './platform/http/errors.js'
import type { createUserClient, Db } from './platform/supabase.js'
import type { createR2Storage } from './r2.js'

export interface Dependencies {
  adminSupabase: Db
  jsonError: typeof jsonError
  requireAdminReauthentication: RequestHandler
  authenticateMobile: RequestHandler
  createUserSupabase: (token: string) => ReturnType<typeof createUserClient>
  cargarOpcionesOrganizacion: () => ReturnType<typeof cargarOpcionesOrganizacion>
  fotoStorage: ReturnType<typeof createFotoStorage>
  activacionesBucket: string
  r2: ReturnType<typeof createR2Storage>
  r2Respaldos: ReturnType<typeof createR2Storage>
  r2UploadsEnabled: boolean
  abrirFuenteRespaldo: () => ReturnType<typeof abrirFuentePostgres>
  cronSecret: string | undefined
  archiveRetentionDays: number
  storageLimitMb: string | undefined
  databaseLimitMb: string | undefined
  evidenceSecret: string | undefined
  metricsPageSize: number
}

export type AppOptions = { env?: NodeJS.ProcessEnv } & Partial<Pick<
  Dependencies,
  'adminSupabase' | 'r2' | 'r2Respaldos' | 'createUserSupabase' | 'abrirFuenteRespaldo' | 'metricsPageSize'
>>
