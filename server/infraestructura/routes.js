// @ts-check
import { RESPALDO_ESTADO_KEY } from '../mantenimiento/respaldoDb.js'
import { R2_USO_KEY } from '../r2.js'
import { calculateBucketUsageBytes, estimateDatabaseUsageFromActivaciones } from './data.js'
import {
  estimateCombinedActivationCapacity,
  parseOptionalMegabytes,
  R2_FREE_PLAN_STORAGE_BYTES,
  SUPABASE_FREE_PLAN_REFERENCE,
} from './rules.js'

/** @param {import('express').Express} app @param {import('../dependencies.js').Dependencies} deps */
export function registrarRutasInfraestructura(app, { adminSupabase, jsonError, activacionesBucket, r2, r2Respaldos, r2UploadsEnabled, storageLimitMb, databaseLimitMb, archiveRetentionDays }) {
  const configuredStorageLimitBytes = parseOptionalMegabytes(storageLimitMb)
  const configuredDatabaseLimitBytes = parseOptionalMegabytes(databaseLimitMb)
  const storageLimitBytes =
    configuredStorageLimitBytes ?? SUPABASE_FREE_PLAN_REFERENCE.file_storage_limit_bytes
  const databaseLimitBytes =
    configuredDatabaseLimitBytes ?? SUPABASE_FREE_PLAN_REFERENCE.database_limit_bytes
  const storageLimitSource =
    configuredStorageLimitBytes == null ? 'supabase_free_default' : 'env_admin_storage_limit_mb'
  const databaseLimitSource =
    configuredDatabaseLimitBytes == null ? 'supabase_free_default' : 'env_admin_database_limit_mb'

  app.get(
    '/admin/storage/summary',
    async (_req, res) => {
      const leerJsonRespaldos = (key) => (r2Respaldos
        ? r2Respaldos.getJson(key).then((data) => ({ data, error: null }), (error) => ({ data: null, error }))
        : Promise.resolve({ data: null, error: null }))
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
        calculateBucketUsageBytes(adminSupabase, activacionesBucket).then((data) => ({ data, error: null }), (error) => ({ data: null, error })),
        leerJsonRespaldos(R2_USO_KEY),
        leerJsonRespaldos(RESPALDO_ESTADO_KEY),
        /** @type {PromiseLike<{ data: any, error: any }>} */ (adminSupabase.rpc('get_database_size_bytes')),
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
}
