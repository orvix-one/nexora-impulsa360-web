// @ts-check
import crypto from 'node:crypto'
import { noCache } from '../platform/http/errors.js'
import { sanitizeLogDetails } from '../platform/http/logs.js'
import { aplicarAlcance } from '../alcance.js'
import { buildEvidenceLinkPath } from '../evidencias/enlaces.js'
import { resolveStorageObjectPathFromFotoUrl } from '../storagePaths.js'
import { isValidEmail, normalizeNullableText, normalizeText } from '../../shared/text.js'
import { esUuid } from '../../shared/uuid.js'
import {
  activationClassificationUpdate,
  isCreditosEligible,
  isRemesasEligible,
  normalizeActivationClassification,
  validateActivationClassification,
  validateActivationTextLengths,
} from '../../shared/activationEditing.js'
import { attachActivationCreatorEmail } from './datos.js'
import { fetchActivaciones } from './exportacion.js'
import { aplicarFiltrosActivaciones, normalizarFiltros, resolverMunicipiosDePlaza } from './filtros.js'
import {
  ACTIVATION_PHOTO_MAX_BYTES,
  ACTIVATION_PHOTO_TYPES,
  attachActivationSignedPhotos,
  isValidActivationPhotoBuffer,
  parseActivationPhotoBody,
} from './fotos.js'
import { PLAZA_DEL_MUNICIPIO, SELECT_LISTADO_ACTIVACIONES, conPlazaSinMunicipio, parsearPagina } from './listado.js'
import { ACTIVATION_EDITABLE_FIELDS, ALLOWED_STORE_SIZES } from './reglas.js'

/** @param {import('express').Express} app @param {import('../dependencies.js').Dependencies} deps */
export function registrarRutasPortalActivaciones(app, { adminSupabase, jsonError, fotoStorage, activacionesBucket, evidenceSecret }) {
  app.get('/portal/activations/page', async (req, res) => {
    const filtros = await resolverMunicipiosDePlaza(adminSupabase, normalizarFiltros(req.query))
    const { page, pageSize } = parsearPagina(req.query)
    const construir = (select, options) => {
      return aplicarAlcance(aplicarFiltrosActivaciones(adminSupabase.from('activaciones').select(select, options), filtros), req.alcance)
    }
    const base = construir(SELECT_LISTADO_ACTIVACIONES, { count: 'exact' })
    if (!base) { res.json({ activations: [], total: 0, page, pageSize }); return }
    const from = (page - 1) * pageSize
    const { data, count, error } = await base
      .order('fecha_activacion', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1)
    if (error?.code === 'PGRST103') {
      const { count: total } = await construir('id', { count: 'exact', head: true })
      res.json({ activations: [], total: total ?? 0, page, pageSize })
      return
    }
    if (error) { jsonError(res, 500, 'No se pudo obtener activaciones.', error.message); return }
    res.json({ activations: (data ?? []).map(conPlazaSinMunicipio), total: count ?? 0, page, pageSize })
  })

  app.get('/portal/activations/export-rows', async (req, res) => {
    const rows = await fetchActivaciones(adminSupabase, await resolverMunicipiosDePlaza(adminSupabase, normalizarFiltros(req.query)), req.alcance)
    const conCorreo = await attachActivationCreatorEmail(adminSupabase, rows)
    noCache(res)
    res.json({
      activations: conCorreo.map((row) => ({
        ...row,
        foto_url_evidencia: buildEvidenceLinkPath(evidenceSecret, row, 'principal', activacionesBucket),
        foto_cash_in_evidencia: buildEvidenceLinkPath(evidenceSecret, row, 'cash-in', activacionesBucket),
      })),
    })
  })

  app.get('/portal/activations/:id', async (req, res) => {
    const id = String(req.params.id ?? '')
    if (!esUuid(id)) { jsonError(res, 400, 'Identificador de activacion invalido.'); return }
    const query = aplicarAlcance(adminSupabase.from('activaciones').select(`*, municipio:municipio_id(${PLAZA_DEL_MUNICIPIO})`).eq('id', id), req.alcance)
    if (!query) { jsonError(res, 404, 'Activacion no encontrada.'); return }
    const { data, error } = await query.maybeSingle()
    if (error) { jsonError(res, 500, 'No se pudo obtener la activacion.', error.message); return }
    if (!data) { jsonError(res, 404, 'Activacion no encontrada.'); return }
    try {
      const conCorreo = await attachActivationCreatorEmail(adminSupabase, [conPlazaSinMunicipio(data)])
      const [activation] = await attachActivationSignedPhotos(fotoStorage, activacionesBucket, conCorreo, evidenceSecret)
      res.json({ activation })
    } catch (photoError) {
      jsonError(res, 500, 'No se pudo preparar enlaces seguros de evidencias.', photoError?.message)
    }
  })
}

/** @param {import('express').Express} app @param {import('../dependencies.js').Dependencies} deps */
export function registrarRutasActivaciones(app, { adminSupabase, jsonError, fotoStorage, activacionesBucket, requireAdminReauthentication }) {
  app.put(
    '/admin/activaciones/:activacionId/fotos/:tipo',
    parseActivationPhotoBody,
    async (req, res) => {
      const activacionId = normalizeText(req.params?.activacionId)
      const tipo = normalizeText(req.params?.tipo).toLowerCase()
      const fieldByType = { principal: 'foto_url', 'cash-in': 'foto_cash_in' }
      const photoField = fieldByType[tipo]
      const mimeType = normalizeText(req.headers['content-type']).split(';')[0].toLowerCase()
      const extension = ACTIVATION_PHOTO_TYPES[mimeType]

      if (!activacionId) {
        jsonError(res, 400, 'Parametro activacionId requerido.')
        return
      }
      if (!photoField) {
        jsonError(res, 400, 'Tipo de foto invalido.')
        return
      }
      if (!extension || !isValidActivationPhotoBuffer(req.body, mimeType)) {
        jsonError(res, 415, 'La foto debe ser JPEG, PNG o WebP valido.')
        return
      }
      if (req.body.length > ACTIVATION_PHOTO_MAX_BYTES) {
        jsonError(res, 413, 'La foto excede el limite de 10 MB.')
        return
      }

      const { data: existingRow, error: existingError } = await adminSupabase
        .from('activaciones')
        .select('id,foto_url,foto_cash_in')
        .eq('id', activacionId)
        .maybeSingle()
      if (existingError) {
        jsonError(res, 500, 'No se pudo leer la activacion.', existingError)
        return
      }
      if (!existingRow?.id) {
        jsonError(res, 404, 'No se encontro la activacion indicada.')
        return
      }

      const newObjectPath = `portal-reemplazos/${photoField}/${crypto.randomUUID()}.${extension}`
      let newStoredValue
      try {
        newStoredValue = await fotoStorage.uploadNew(newObjectPath, req.body, mimeType)
      } catch (uploadError) {
        jsonError(res, 500, 'No se pudo guardar la nueva foto.', uploadError)
        return
      }

      const { data: updatedRow, error: updateError } = await adminSupabase
        .from('activaciones')
        .update(/** @type {any} */ ({ [photoField]: newStoredValue }))
        .eq('id', activacionId)
        .select('*')
        .maybeSingle()
      if (updateError || !updatedRow?.id) {
        try {
          await fotoStorage.remove([newStoredValue])
        } catch (cleanupError) {
          console.error('[admin-api] No se pudo limpiar una foto nueva sin referencia.', sanitizeLogDetails(cleanupError))
        }
        jsonError(res, updateError ? 500 : 404, updateError ? 'No se pudo actualizar la activacion.' : 'No se encontro la activacion indicada.', updateError)
        return
      }

      const previousStoredValue = existingRow[photoField]
      let warning = null
      if (previousStoredValue && previousStoredValue !== newStoredValue) {
        let removePreviousError = null
        try {
          await fotoStorage.remove([previousStoredValue])
        } catch (error) {
          removePreviousError = error
        }
        if (removePreviousError) {
          warning = 'La foto fue reemplazada, pero no se pudo eliminar el archivo anterior.'
          console.error('[admin-api] No se pudo eliminar una foto reemplazada.', sanitizeLogDetails(removePreviousError))
        }
      }

      let activation
      try {
        const signedRows = await attachActivationSignedPhotos(fotoStorage, activacionesBucket, [updatedRow])
        activation = signedRows[0]
      } catch (signedUrlError) {
        activation = {
          ...updatedRow,
          foto_url_signed: null,
          foto_cash_in_signed: null,
        }
        warning = [warning, 'La foto fue reemplazada, pero su enlace seguro no esta disponible temporalmente.']
          .filter(Boolean)
          .join(' ')
        console.error('[admin-api] No se pudo generar el enlace seguro de una foto reemplazada.', sanitizeLogDetails(signedUrlError))
      }

      res.json({ ok: true, activation, warning })
    }
  )

  app.patch(
    '/admin/activaciones/:activacionId',
    async (req, res) => {
      const activacionId = normalizeText(req.params?.activacionId)
      const editReason = normalizeText(req.body?.motivoEdicion)
      const activationCategory = normalizeText(req.body?.categoriaActivacion)
      const changes = req.body?.changes
      const unexpectedBodyFields = Object.keys(req.body ?? {}).filter(
        (key) => !['changes', 'motivoEdicion', 'categoriaActivacion'].includes(key)
      )

      if (!activacionId) {
        jsonError(res, 400, 'Parametro activacionId requerido.')
        return
      }
      if (!editReason) {
        jsonError(res, 400, 'El motivo de edicion es obligatorio.')
        return
      }
      if (unexpectedBodyFields.length) {
        jsonError(res, 400, `Campos de solicitud no permitidos: ${unexpectedBodyFields.join(', ')}.`)
        return
      }
      if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
        jsonError(res, 400, 'changes debe ser un objeto con los campos a modificar.')
        return
      }

      const changeKeys = Object.keys(changes)
      const forbiddenFields = changeKeys.filter((key) => !ACTIVATION_EDITABLE_FIELDS.has(key))
      if (forbiddenFields.length) {
        jsonError(res, 400, `Campos no permitidos: ${forbiddenFields.join(', ')}.`)
        return
      }
      if (!changeKeys.length) {
        jsonError(res, 400, 'No se enviaron cambios para guardar.')
        return
      }

      const updatePayload = {}
      for (const key of changeKeys) {
        if (['comercio_fuera_mercado', 'descargo_app', 'registro', 'cash_in',
          'cash_out', 'p2p', 'qr_fisico', 'respaldo', 'creditos', 'remesas', 'hubo_error'].includes(key)) {
          if (key === 'comercio_fuera_mercado' && changes[key] === null) {
            updatePayload[key] = null
          } else if (typeof changes[key] !== 'boolean') {
            jsonError(res, 400, `${key} debe ser booleano.`)
            return
          } else {
            updatePayload[key] = changes[key]
          }
        } else {
          updatePayload[key] = normalizeNullableText(changes[key])
        }
      }

      if (updatePayload.email_cliente && !isValidEmail(updatePayload.email_cliente)) {
        jsonError(res, 400, 'El correo del cliente no es valido.')
        return
      }
      if (updatePayload.telefono_cliente && !/^\+?[0-9\s()-]{6,20}$/.test(updatePayload.telefono_cliente)) {
        jsonError(res, 400, 'El telefono no tiene un formato valido.')
        return
      }
      if (updatePayload.tamano_tienda && !ALLOWED_STORE_SIZES.has(updatePayload.tamano_tienda)) {
        jsonError(res, 400, 'tamano_tienda debe ser Pequeña, Mediana o Grande.')
        return
      }
      const textLengthError = validateActivationTextLengths(updatePayload)
      if (textLengthError) {
        jsonError(res, 400, textLengthError)
        return
      }

      const { data: existingRow, error: existingErr } = await adminSupabase
        .from('activaciones')
        .select('*')
        .eq('id', activacionId)
        .maybeSingle()
      if (existingErr) {
        jsonError(res, 500, 'No se pudo leer la activacion.', existingErr.message)
        return
      }
      if (!existingRow?.id) {
        jsonError(res, 404, 'No se encontro la activacion indicada.')
        return
      }

      const classificationKeys = new Set([
        'tipo_activacion', 'tamano_tienda', 'tipo_tienda', 'tipo_comercio',
        'rubro_comercio', 'rubro_comercio_otro', 'comercio_fuera_mercado',
      ])
      if (changeKeys.some((key) => classificationKeys.has(key))) {
        const normalizedClassification = normalizeActivationClassification({
          ...existingRow,
          ...updatePayload,
          tipo_grupo: activationCategory,
        }, existingRow)
        const classificationError = validateActivationClassification(normalizedClassification, existingRow)
        if (classificationError) {
          jsonError(res, 400, classificationError)
          return
        }
        Object.assign(updatePayload, activationClassificationUpdate(normalizedClassification))
      }

      const eligibilityRow = {
        ...existingRow,
        ...updatePayload,
        tipo_grupo: activationCategory || undefined,
      }
      if (updatePayload.creditos === true && !isCreditosEligible(eligibilityRow)) {
        jsonError(res, 400, 'Créditos no aplica al subtipo seleccionado.')
        return
      }
      if (updatePayload.remesas === true && !isRemesasEligible(eligibilityRow)) {
        jsonError(res, 400, 'Remesas no aplica al subtipo seleccionado.')
        return
      }

      const actualUpdatePayload = Object.fromEntries(
        Object.entries(updatePayload).filter(([key, value]) => {
          const previousValue = existingRow[key] === '' ? null : existingRow[key]
          return previousValue !== value
        })
      )
      const actualChangeKeys = Object.keys(actualUpdatePayload)
      if (!actualChangeKeys.length) {
        jsonError(res, 400, 'No hay cambios nuevos para guardar.')
        return
      }

      const mergedRow = { ...existingRow, ...actualUpdatePayload }
      if (normalizeText(mergedRow.rubro_comercio).toLowerCase() === 'otro' &&
        !normalizeText(mergedRow.rubro_comercio_otro)) {
        jsonError(res, 400, 'rubro_comercio_otro es obligatorio cuando el rubro es Otro.')
        return
      }
      if (mergedRow.hubo_error === true && !normalizeText(mergedRow.tipo_error)) {
        jsonError(res, 400, 'tipo_error es obligatorio cuando hubo_error es verdadero.')
        return
      }
      if (mergedRow.hubo_error === true && normalizeText(mergedRow.tipo_error) === 'Otro' &&
        !normalizeText(mergedRow.descripcion_error)) {
        jsonError(res, 400, 'descripcion_error es obligatoria cuando tipo_error es Otro.')
        return
      }

      const { data: updatedRow, error: updateErr } = await adminSupabase
        .from('activaciones')
        .update(/** @type {any} */ (actualUpdatePayload))
        .eq('id', activacionId)
        .select('*')
        .maybeSingle()
      if (updateErr) {
        jsonError(res, 500, 'No se pudo actualizar la activacion.', updateErr.message)
        return
      }
      if (!updatedRow?.id) {
        jsonError(res, 404, 'No se encontro la activacion al guardar los cambios.')
        return
      }

      console.info('[admin-api] Activacion editada', {
        activacionId,
        camposModificados: actualChangeKeys,
        fecha: new Date().toISOString(),
      })
      res.json({ activation: updatedRow })
    }
  )

  app.delete(
    '/admin/activaciones/:activacionId',
    requireAdminReauthentication,
    async (req, res) => {
      const activacionId = normalizeText(req.params?.activacionId)
      if (!activacionId) {
        jsonError(res, 400, 'Parametro activacionId requerido.')
        return
      }

      const { data: existingRow, error: existingRowErr } = await adminSupabase
        .from('activaciones')
        .select('id, foto_url, foto_cash_in')
        .eq('id', activacionId)
        .maybeSingle()

      if (existingRowErr) {
        jsonError(res, 500, 'No se pudo leer la activacion.', existingRowErr.message)
        return
      }

      if (!existingRow?.id) {
        jsonError(res, 404, 'No se encontro la activacion indicada.')
        return
      }

      const storedPhotoValues = [existingRow.foto_url, existingRow.foto_cash_in]
        .filter((value) => resolveStorageObjectPathFromFotoUrl(value, activacionesBucket))
      const storageObjectPaths = [...new Set(
        storedPhotoValues.map((value) => resolveStorageObjectPathFromFotoUrl(value, activacionesBucket))
      )]

      const { data: deletedRows, error: deleteActivationErr } = await adminSupabase
        .from('activaciones')
        .delete()
        .eq('id', activacionId)
        .select('id')

      if (deleteActivationErr) {
        jsonError(res, 500, 'No se pudo eliminar la activacion.', deleteActivationErr.message)
        return
      }

      const deletedActivation = Array.isArray(deletedRows) && deletedRows.length > 0
      if (!deletedActivation) {
        jsonError(res, 404, 'No se encontro la activacion indicada para eliminar.')
        return
      }

      const photoDelete = {
        attempted: storageObjectPaths.length > 0,
        ok: true,
        bucket: activacionesBucket,
        object_paths: storageObjectPaths,
        message: storageObjectPaths.length
          ? 'Fotos eliminadas correctamente.'
          : 'La activacion no tenia fotos asociadas.',
      }

      if (storageObjectPaths.length) {
        try {
          await fotoStorage.remove(storedPhotoValues)
        } catch (removePhotoErr) {
          photoDelete.ok = false
          photoDelete.message = removePhotoErr.message
        }
      }

      if (!photoDelete.ok) {
        res.json({
          ok: true,
          warning:
            'La activacion se elimino, pero no fue posible borrar la foto del almacenamiento.',
          deleted_activation: true,
          photoDelete,
        })
        return
      }

      res.json({
        ok: true,
        deleted_activation: true,
        photoDelete,
      })
    }
  )
}
