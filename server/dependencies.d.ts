import type { RequestHandler } from 'express'
import type { createFotoStorage } from './fotoStorage.js'
import type { cargarOpcionesOrganizacion } from './organizacion/datos.js'
import type { jsonError } from './platform/http/errors.js'
import type { Db } from './platform/supabase.js'

export interface Dependencies {
  adminSupabase: Db
  jsonError: typeof jsonError
  requireAdminReauthentication: RequestHandler
  cargarOpcionesOrganizacion: () => ReturnType<typeof cargarOpcionesOrganizacion>
  fotoStorage: ReturnType<typeof createFotoStorage>
  activacionesBucket: string
  evidenceSecret: string | undefined
  metricsPageSize: number
}
