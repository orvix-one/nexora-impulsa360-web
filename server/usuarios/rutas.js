// @ts-check
// User routes: the scoped portal list and the admin lifecycle (create, edit, roles, status, password, delete).
import { isStrongPassword } from '../platform/http/validation.js'
import { sanitizeLogDetails } from '../platform/http/logs.js'
import { isValidEmail, normalizeEmail, normalizeNullableText, normalizeText } from '../../shared/text.js'
import {
  adjuntarRoles,
  cambiarAcceso,
  COLUMNAS_USUARIO_ADMIN,
  COLUMNAS_USUARIO_PORTAL,
  descartarUsuarioCreado,
  enriquecerConOrganizacion,
  resolverEquipoDelLider,
  sincronizarEquiposActivador,
  sincronizarEquiposFacturador,
  sincronizarEquiposLider,
  sincronizarRoles,
  tieneHistorial,
} from './datos.js'
import { conMarcaDeAcceso, equiposActivosONull, ESTADOS_PERMITIDOS, resolverRoles, ROLES_PERMITIDOS } from './reglas.js'

/**
 * @typedef {object} DependenciasUsuarios
 * @property {import('../platform/supabase.js').Db} adminSupabase
 * @property {typeof import('../platform/http/errors.js').jsonError} jsonError
 * @property {import('express').RequestHandler} [requireAdminReauthentication]
 * @property {() => Promise<any>} [cargarOpcionesOrganizacion]
 */

/**
 * Mount after the portal scope middleware.
 * @param {import('express').Express} app
 * @param {DependenciasUsuarios} deps
 */
export function registrarRutasPortalUsuarios(app, { adminSupabase, jsonError }) {
  app.get('/portal/users', async (req, res) => {
    const soloActivadores = req.alcance.tipo === 'banco'
    let query = adminSupabase.from('activadores')
      .select(soloActivadores ? `${COLUMNAS_USUARIO_PORTAL},activador_roles!inner(rol)` : COLUMNAS_USUARIO_PORTAL)
      .order('nombre')
    if (req.alcance.tipo === 'lider') query = query.in('usuario_id', req.alcance.userIds)
    if (soloActivadores) query = query.eq('activador_roles.rol', 'activador')
    const { data, error } = await query
    if (error) { jsonError(res, 500, 'No se pudo obtener usuarios.', error.message); return }
    // The embedded role rows only filter the bank's list; they are not part of the response.
    const users = (/** @type {any[]} */ (data ?? [])).map(({ activador_roles: _filtro, ...user }) => user)
    const leaderIds = [...new Set(users.map((item) => item.lider_id).filter(Boolean))]
    let leaderNames = new Map()
    if (leaderIds.length) {
      const { data: leaders, error: leadersError } = await adminSupabase
        .from('activadores')
        .select('usuario_id,nombre')
        .in('usuario_id', leaderIds)
      if (leadersError) { jsonError(res, 500, 'No se pudo resolver los lideres.', leadersError.message); return }
      leaderNames = new Map((leaders ?? []).map((leader) => [leader.usuario_id, leader.nombre]))
    }
    const resolvedUsers = users.map((item) => ({ ...item, lider_nombre: leaderNames.get(item.lider_id) ?? null }))
    res.json({ users: conMarcaDeAcceso(await adjuntarRoles(adminSupabase, await enriquecerConOrganizacion(adminSupabase, resolvedUsers))) })
  })
}

/**
 * Mount after the admin guards.
 * @param {import('express').Express} app
 * @param {Required<DependenciasUsuarios>} deps
 */
export function registrarRutasUsuarios(app, { adminSupabase, jsonError, requireAdminReauthentication, cargarOpcionesOrganizacion }) {
  app.get(
    '/admin/users',
    async (_req, res) => {
      const { data, error } = await adminSupabase
        .from('activadores')
        .select(COLUMNAS_USUARIO_ADMIN)
        .order('nombre', { ascending: true })

      if (error) {
        jsonError(res, 500, error.message)
        return
      }

      res.json({ users: conMarcaDeAcceso(await adjuntarRoles(adminSupabase, await enriquecerConOrganizacion(adminSupabase, data ?? []))) })
    }
  )

  app.post(
    '/admin/users',
    async (req, res) => {
      const rawEmail = req.body?.email
      const rawPassword = req.body?.password
      const requestedTeamId = normalizeNullableText(req.body?.equipo_id)
      const requestedTeamIds = Array.isArray(req.body?.equipo_ids) ? req.body.equipo_ids : []
      const requestedBillerTeamIds = Array.isArray(req.body?.facturador_equipo_ids) ? req.body.facturador_equipo_ids : []
      let memberTeamIds = Array.isArray(req.body?.equipos_activador) ? req.body.equipos_activador : []
      const rawNombre = req.body?.nombre
      const rawPlaza = req.body?.plaza
      let roleSelection
      try { roleSelection = resolverRoles(req.body) }
      catch (error) { jsonError(res, 400, error.message); return }
      const { rol, roles } = roleSelection
      const esLider = roles.includes('lider')
      const esActivador = roles.includes('activador')
      const esFacturador = roles.includes('facturador')
      let liderId = esActivador ? normalizeNullableText(req.body?.lider_id) : null

      const email = normalizeEmail(rawEmail)
      const password = typeof rawPassword === 'string' ? rawPassword : ''
      const nombre = normalizeText(rawNombre)
      let plaza = normalizeNullableText(rawPlaza)
      let teamId = null
      let teamPlazaId = null

      if (esActivador) {
        const options = await cargarOpcionesOrganizacion()
        if (requestedTeamId) {
          const selectedTeam = options.equipos.find((team) => team.id === requestedTeamId && team.activo)
          const selectedPlaza = options.plazas.find((item) => item.id === selectedTeam?.plaza_id)
          if (!selectedTeam || !selectedPlaza) {
            jsonError(res, 400, 'El equipo seleccionado debe estar activo y tener una plaza valida.')
            return
          }
          teamId = selectedTeam.id
          teamPlazaId = selectedTeam.plaza_id
          liderId = selectedTeam.lider_actual_id ?? null
          plaza = selectedPlaza.nombre
        }
        memberTeamIds = equiposActivosONull(options, memberTeamIds)
        if (!memberTeamIds) {
          jsonError(res, 400, 'Uno o mas equipos del activador no existen o estan inactivos.')
          return
        }
      }
      if (esActivador && !teamId && req.body?.equipo_id === undefined) teamId = await resolverEquipoDelLider(adminSupabase, liderId, plaza)

      if (esLider) {
        const options = await cargarOpcionesOrganizacion()
        const selectedTeams = options.equipos.filter((team) => requestedTeamIds.includes(team.id))
        if (selectedTeams.length !== new Set(requestedTeamIds).size) {
          jsonError(res, 400, 'Uno o mas equipos seleccionados no existen o estan inactivos.')
          return
        }
      }

      if (esFacturador) {
        const options = await cargarOpcionesOrganizacion()
        const selectedTeams = options.equipos.filter((team) => requestedBillerTeamIds.includes(team.id) && team.activo)
        if (selectedTeams.length !== new Set(requestedBillerTeamIds).size) {
          jsonError(res, 400, 'Uno o mas equipos facturados no existen o estan inactivos.')
          return
        }
      }

      if (!email || !password || !nombre) {
        jsonError(res, 400, 'email, password y nombre son obligatorios.')
        return
      }

      if (!isValidEmail(email)) {
        jsonError(res, 400, 'email invalido.')
        return
      }

      if (!isStrongPassword(password)) {
        jsonError(res, 400, 'La contrasena debe tener al menos 10 caracteres, mayuscula, minuscula, numero y simbolo.')
        return
      }

      if (!ROLES_PERMITIDOS.has(rol)) {
        jsonError(res, 400, 'rol invalido.')
        return
      }

      if (liderId) {
        const { data: leader, error: leaderErr } = await adminSupabase.from('activadores')
          .select('usuario_id').eq('usuario_id', liderId).eq('estado', 'activo').maybeSingle()
        const { data: leaderRole, error: leaderRoleErr } = await adminSupabase.from('activador_roles')
          .select('usuario_id').eq('usuario_id', liderId).eq('rol', 'lider').maybeSingle()
        if (leaderErr || !leader || leaderRoleErr || !leaderRole) {
          jsonError(res, 400, 'lider_id debe corresponder a un lider activo.', leaderErr?.message ?? leaderRoleErr?.message)
          return
        }
      }

      const { data: created, error: createErr } = await adminSupabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { nombre, plaza },
      })

      if (createErr || !created?.user) {
        jsonError(res, 400, createErr?.message ?? 'No se pudo crear el usuario en Auth.')
        return
      }

      const insertedUser = {
        usuario_id: created.user.id,
        auth_user_id: created.user.id,
        email,
        nombre,
        plaza,
        rol,
        estado: 'activo',
        lider_id: liderId,
      }
      if (esActivador && !teamId) insertedUser.organizacion_pendiente = true
      if (teamId) {
        insertedUser.equipo_id = teamId
        insertedUser.plaza_base = plaza
        if (teamPlazaId) {
          insertedUser.plaza_id = teamPlazaId
          insertedUser.organizacion_pendiente = false
        }
      }

      const { error: insertErr } = await adminSupabase.from('activadores').insert(insertedUser)

      if (insertErr) {
        await adminSupabase.auth.admin.deleteUser(created.user.id)
        jsonError(
          res,
          500,
          'No se pudo guardar el usuario en activadores. Se revirtio la creacion en Auth automaticamente.',
          insertErr.message
        )
        return
      }

      try {
        await sincronizarRoles(adminSupabase, created.user.id, roles)
      } catch (error) {
        const cleanupErrors = []
        try {
          const { error: cleanupError } = await adminSupabase.from('activadores').delete().eq('usuario_id', created.user.id)
          if (cleanupError) cleanupErrors.push(cleanupError.message)
        } catch (cleanupError) { cleanupErrors.push(cleanupError.message) }
        try {
          const { error: cleanupError } = await adminSupabase.auth.admin.deleteUser(created.user.id)
          if (cleanupError) cleanupErrors.push(cleanupError.message)
        } catch (cleanupError) { cleanupErrors.push(cleanupError.message) }
        jsonError(res, 500, cleanupErrors.length ? 'No se pudieron asignar roles; revisar limpieza del usuario.' : 'No se pudieron asignar roles; se elimino el usuario creado.',
          [error.message, ...cleanupErrors].join('; '))
        return
      }

      if (esActivador && teamId) {
        try {
          await sincronizarEquiposActivador(adminSupabase, created.user.id, memberTeamIds)
        } catch (error) {
          await descartarUsuarioCreado(adminSupabase, created.user.id)
          jsonError(res, 409, 'No se pudieron asignar los equipos al activador.', error?.message)
          return
        }
      }

      if (esLider) {
        try {
          await sincronizarEquiposLider(adminSupabase, created.user.id, requestedTeamIds)
        } catch (error) {
          await descartarUsuarioCreado(adminSupabase, created.user.id)
          jsonError(res, 409, 'No se pudieron asignar los equipos al lider.', error?.message)
          return
        }
      }

      if (esFacturador) {
        try {
          await sincronizarEquiposFacturador(adminSupabase, created.user.id, nombre, requestedBillerTeamIds, true)
        } catch (error) {
          await descartarUsuarioCreado(adminSupabase, created.user.id)
          jsonError(res, 409, 'No se pudieron asignar los equipos al facturador.', error?.message)
          return
        }
      }

      res.status(201).json({ user: { ...insertedUser, roles } })
    }
  )

  app.post(
    '/admin/users/:userId/reset-password',
    async (req, res) => {
      const userId = normalizeText(req.params?.userId)
      const password = typeof req.body?.password === 'string' ? req.body.password : ''

      if (!userId) {
        jsonError(res, 400, 'Parametro userId requerido.')
        return
      }
      if (!isStrongPassword(password)) {
        jsonError(res, 400, 'La contrasena debe tener al menos 10 caracteres, mayuscula, minuscula, numero y simbolo.')
        return
      }

      const { data: targetProfile, error: targetProfileError } = await adminSupabase.from('activadores')
        .select('usuario_id,auth_user_id').eq('usuario_id', userId).maybeSingle()
      if (targetProfileError || !targetProfile) {
        jsonError(res, 404, 'No se encontro el usuario solicitado.')
        return
      }
      if (!targetProfile.auth_user_id) {
        jsonError(res, 409, 'El perfil no tiene cuenta de acceso para restablecer.')
        return
      }

      const { data: existingAuthUser, error: getUserError } = await adminSupabase.auth.admin.getUserById(targetProfile.auth_user_id)
      if (getUserError || !existingAuthUser?.user) {
        jsonError(res, 404, 'No se encontro el usuario solicitado.')
        return
      }

      const { error: updatePasswordError } = await adminSupabase.auth.admin.updateUserById(targetProfile.auth_user_id, { password })
      if (updatePasswordError) {
        jsonError(res, 500, 'No se pudo restablecer la contrasena.')
        return
      }

      res.json({ ok: true })
    }
  )

  app.patch(
    '/admin/users/:userId',
    async (req, res) => {
      const { userId } = req.params

      const rawNombre = req.body?.nombre
      const rawPlaza = req.body?.plaza
      const rawEmail = req.body?.email
      const rawEmailConfirm = req.body?.emailConfirm
      const requestedTeamId = normalizeNullableText(req.body?.equipo_id)
      const requestedTeamIds = Array.isArray(req.body?.equipo_ids) ? req.body.equipo_ids : []
      const requestedBillerTeamIds = Array.isArray(req.body?.facturador_equipo_ids) ? req.body.facturador_equipo_ids : []
      let memberTeamIds = Array.isArray(req.body?.equipos_activador) ? req.body.equipos_activador : null
      const requestedRol = normalizeText(req.body?.rol)

      const nombre = normalizeText(rawNombre)
      let plaza = normalizeNullableText(rawPlaza)
      const shouldUpdateEmail = typeof rawEmail === 'string'
      const email = shouldUpdateEmail ? normalizeEmail(rawEmail) : null
      const emailConfirm = rawEmailConfirm === true

      if (!nombre) {
        jsonError(res, 400, 'nombre es obligatorio.')
        return
      }

      if (shouldUpdateEmail && !email) {
        jsonError(res, 400, 'email es obligatorio cuando se desea actualizar.')
        return
      }

      if (shouldUpdateEmail && !isValidEmail(email)) {
        jsonError(res, 400, 'email invalido.')
        return
      }

      if (requestedRol && !ROLES_PERMITIDOS.has(requestedRol)) {
        jsonError(res, 400, 'rol invalido.')
        return
      }

      const { data: previousRow, error: previousRowErr } = await adminSupabase
        .from('activadores')
        .select('*')
        .eq('usuario_id', userId)
        .maybeSingle()

      if (previousRowErr) {
        jsonError(res, 500, previousRowErr.message)
        return
      }

      if (!previousRow) {
        jsonError(res, 404, 'No se encontro el usuario en la tabla activadores.')
        return
      }

      const previousEmail = normalizeEmail(previousRow.email) || null
      const emailChanged = shouldUpdateEmail && email !== previousEmail
      const authIdForUpdate = previousRow.auth_user_id ?? null
      if (!authIdForUpdate && emailChanged) {
        jsonError(res, 409, 'El perfil no tiene cuenta de acceso para actualizar credenciales.')
        return
      }

      const { data: previousRoleRows, error: previousRolesError } = await adminSupabase
        .from('activador_roles').select('rol').eq('usuario_id', userId)
      if (previousRolesError) { jsonError(res, 500, previousRolesError.message); return }
      const previousRoles = (previousRoleRows ?? []).map((row) => row.rol)
      let roleSelection
      try { roleSelection = resolverRoles(req.body, previousRoles, previousRow.rol) }
      catch (error) { jsonError(res, 400, error.message); return }
      const { rol, roles } = roleSelection
      const esLider = roles.includes('lider')
      const esActivador = roles.includes('activador')
      const esFacturador = roles.includes('facturador')
      let liderId = esActivador
        ? (req.body?.lider_id === undefined ? previousRow.lider_id : normalizeNullableText(req.body.lider_id))
        : null
      let teamId = null
      let teamPlazaId = null
      if (esActivador) {
        const options = await cargarOpcionesOrganizacion()
        if (requestedTeamId) {
          const selectedTeam = options.equipos.find((team) => team.id === requestedTeamId && team.activo)
          const selectedPlaza = options.plazas.find((item) => item.id === selectedTeam?.plaza_id)
          if (!selectedTeam || !selectedPlaza) {
            jsonError(res, 400, 'El equipo seleccionado debe estar activo y tener una plaza valida.')
            return
          }
          teamId = selectedTeam.id
          teamPlazaId = selectedTeam.plaza_id
          liderId = selectedTeam.lider_actual_id ?? null
          plaza = selectedPlaza.nombre
        }
        if (memberTeamIds) {
          memberTeamIds = equiposActivosONull(options, memberTeamIds)
          if (!memberTeamIds) {
            jsonError(res, 409, 'Uno o mas equipos del activador no existen o estan inactivos.')
            return
          }
        }
      }

      if (liderId && !teamId) {
        const { data: leader, error: leaderErr } = await adminSupabase
          .from('activadores')
          .select('usuario_id')
          .eq('usuario_id', liderId)
          .eq('estado', 'activo')
          .maybeSingle()
        const { data: leaderRole, error: leaderRoleErr } = await adminSupabase.from('activador_roles')
          .select('usuario_id').eq('usuario_id', liderId).eq('rol', 'lider').maybeSingle()
        if (leaderErr || !leader || leaderRoleErr || !leaderRole) {
          jsonError(res, 400, 'lider_id debe corresponder a un lider activo.', leaderErr?.message ?? leaderRoleErr?.message)
          return
        }
      }

      const shouldSyncLeaderTeams = esLider || previousRoles.includes('lider')
      if (shouldSyncLeaderTeams) {
        const options = await cargarOpcionesOrganizacion()
        const effectiveTeamIds = esLider ? requestedTeamIds : []
        const selectedTeams = options.equipos.filter((team) => effectiveTeamIds.includes(team.id))
        if (selectedTeams.length !== new Set(effectiveTeamIds).size) {
          jsonError(res, 409, 'La asignacion de equipos del lider no es valida.')
          return
        }
      }

      const hadFacturadorRole = previousRoles.includes('facturador')
      const shouldSyncBillerTeams = esFacturador || hadFacturadorRole
      if (shouldSyncBillerTeams) {
        const options = await cargarOpcionesOrganizacion()
        if (esFacturador) {
          const selectedTeams = options.equipos.filter((team) => requestedBillerTeamIds.includes(team.id) && team.activo)
          if (selectedTeams.length !== new Set(requestedBillerTeamIds).size) {
            jsonError(res, 409, 'La asignacion de equipos del facturador no es valida.')
            return
          }
        }
      }

      const tableUpdatePayload = {
        nombre,
        plaza,
        rol,
        lider_id: liderId,
      }
      if (esActivador && !teamId && req.body?.equipo_id === undefined) teamId = await resolverEquipoDelLider(adminSupabase, liderId, plaza)
      if (teamId) {
        tableUpdatePayload.equipo_id = teamId
        tableUpdatePayload.plaza_base = plaza
        if (teamPlazaId) {
          tableUpdatePayload.plaza_id = teamPlazaId
          tableUpdatePayload.organizacion_pendiente = false
        }
      }
      if (esActivador && !teamId && req.body?.equipo_id === undefined && previousRow.equipo_id) {
        teamId = previousRow.equipo_id
      }
      if ((!esActivador || !teamId) && Object.prototype.hasOwnProperty.call(previousRow, 'equipo_id')) {
        tableUpdatePayload.equipo_id = null
        if (Object.prototype.hasOwnProperty.call(previousRow, 'plaza_id')) tableUpdatePayload.plaza_id = null
        if (Object.prototype.hasOwnProperty.call(previousRow, 'organizacion_pendiente')) tableUpdatePayload.organizacion_pendiente = esActivador
      }
      if (shouldUpdateEmail) {
        tableUpdatePayload.email = email
      }

      const { error: updateTableErr } = await adminSupabase
        .from('activadores')
        .update(tableUpdatePayload)
        .eq('usuario_id', userId)

      if (updateTableErr) {
        jsonError(res, 500, updateTableErr.message)
        return
      }

      async function rollbackUserUpdate() {
        const rollbackPayload = {
            nombre: previousRow.nombre,
            plaza: previousRow.plaza,
            email: previousRow.email ?? null,
            rol: previousRow.rol,
            estado: previousRow.estado,
            lider_id: previousRow.lider_id,
            inhabilitado_at: previousRow.inhabilitado_at,
            motivo_inhabilitacion: previousRow.motivo_inhabilitacion,
          }
        if (Object.prototype.hasOwnProperty.call(previousRow, 'equipo_id')) rollbackPayload.equipo_id = previousRow.equipo_id
        if (Object.prototype.hasOwnProperty.call(previousRow, 'plaza_base')) rollbackPayload.plaza_base = previousRow.plaza_base
        if (Object.prototype.hasOwnProperty.call(previousRow, 'plaza_id')) rollbackPayload.plaza_id = previousRow.plaza_id
        if (Object.prototype.hasOwnProperty.call(previousRow, 'organizacion_pendiente')) rollbackPayload.organizacion_pendiente = previousRow.organizacion_pendiente
        const errors = []
        try {
          const { error: rollbackError } = await adminSupabase
            .from('activadores').update(rollbackPayload).eq('usuario_id', userId)
          if (rollbackError) errors.push(rollbackError.message)
        } catch (error) { errors.push(error.message) }
        try { await sincronizarRoles(adminSupabase, userId, previousRoles) }
        catch (error) { errors.push(error.message) }
        return errors
      }

      try {
        await sincronizarRoles(adminSupabase, userId, roles)
      } catch (error) {
        let rollbackErrors
        try { rollbackErrors = await rollbackUserUpdate() }
        catch (rollbackError) { rollbackErrors = [rollbackError.message] }
        jsonError(res, 500, rollbackErrors.length ? 'No se pudieron sincronizar roles; rollback incompleto.' : 'No se pudieron sincronizar roles; cambios revertidos.',
          [error.message, ...rollbackErrors].join('; '))
        return
      }

      const authUpdatePayload = {
        user_metadata: { nombre, plaza },
      }

      if (emailConfirm) {
        authUpdatePayload.email_confirm = true
      }

      if (emailChanged) {
        authUpdatePayload.email = email
        if (!emailConfirm) {
          authUpdatePayload.email_confirm = true
        }
      }

      let updateAuthErr
      try {
        if (!authIdForUpdate) {
          updateAuthErr = null
        } else {
          const result = await adminSupabase.auth.admin.updateUserById(authIdForUpdate, authUpdatePayload)
          updateAuthErr = result.error
        }
      } catch (error) { updateAuthErr = error }

      if (updateAuthErr) {
        let rollbackErrors
        try { rollbackErrors = await rollbackUserUpdate() }
        catch (error) { rollbackErrors = [error.message] }

        jsonError(
          res,
          500,
          'No se pudo actualizar Auth. Se intento revertir el cambio en tabla para mantener consistencia.',
          [updateAuthErr.message, ...rollbackErrors].join('; ')
        )
        return
      }

      const hadActivadorRole = previousRoles.includes('activador')
      if (esActivador ? memberTeamIds : hadActivadorRole) {
        try {
          await sincronizarEquiposActivador(adminSupabase, userId, esActivador && teamId ? memberTeamIds : [])
        } catch (error) {
          jsonError(res, 409, 'El usuario se actualizo, pero no se pudieron actualizar sus equipos de activador.', error?.message)
          return
        }
      }

      if (shouldSyncLeaderTeams) {
        try {
          await sincronizarEquiposLider(adminSupabase, userId, esLider ? requestedTeamIds : [])
        } catch (error) {
          jsonError(res, 409, 'El usuario se actualizo, pero no se pudieron actualizar sus equipos.', error?.message)
          return
        }
      }

      if (shouldSyncBillerTeams) {
        try {
          await sincronizarEquiposFacturador(adminSupabase, userId, nombre, esFacturador ? requestedBillerTeamIds : [], esFacturador)
        } catch (error) {
          jsonError(res, 409, 'El usuario se actualizo, pero no se pudieron actualizar sus equipos facturados.', error?.message)
          return
        }
      }

      res.json({
        ok: true,
        rol,
        roles,
        emailUpdated: emailChanged,
      })
    }
  )

  app.patch(
    '/admin/users/:userId/status',
    async (req, res) => {
      const { userId } = req.params
      const estado = normalizeText(req.body?.estado)
      const motivo = normalizeNullableText(req.body?.motivo_inhabilitacion)
      const habilitar = estado === 'activo'

      if (!ESTADOS_PERMITIDOS.has(estado)) {
        jsonError(res, 400, 'estado invalido.')
        return
      }
      if (!habilitar && !motivo) {
        jsonError(res, 400, 'El motivo de inhabilitacion es obligatorio.')
        return
      }

      const { data: perfil, error: perfilError } = await adminSupabase
        .from('activadores').select('usuario_id,auth_user_id,estado,equipo_id').eq('usuario_id', userId).maybeSingle()
      if (perfilError) { jsonError(res, 500, 'No se pudo leer el usuario.', perfilError.message); return }
      if (!perfil) { jsonError(res, 404, 'No se encontro el usuario en activadores.'); return }
      if (perfil.estado === estado) { jsonError(res, 409, habilitar ? 'El usuario ya esta activo.' : 'El usuario ya esta inhabilitado.'); return }
      if (!perfil.auth_user_id) { jsonError(res, 409, 'El usuario no tiene cuenta de acceso; no se puede cambiar su estado.'); return }

      const payload = {
        estado,
        inhabilitado_at: habilitar ? null : new Date().toISOString(),
        motivo_inhabilitacion: habilitar ? null : motivo,
      }
      if (habilitar && perfil.equipo_id) {
        const { data: equipo, error: equipoError } = await adminSupabase.from('equipos').select('activo').eq('id', perfil.equipo_id).maybeSingle()
        if (equipoError) { jsonError(res, 500, 'No se pudo verificar el equipo del usuario.', equipoError.message); return }
        if (!equipo?.activo) Object.assign(payload, { equipo_id: null, organizacion_pendiente: true })
      }
      if (!habilitar) {
        const relaciones = await Promise.all([
          adminSupabase.from('activadores').select('usuario_id', { count: 'exact', head: true }).eq('lider_id', userId).eq('estado', 'activo'),
          adminSupabase.from('equipos').select('id', { count: 'exact', head: true }).eq('lider_actual_id', userId).eq('activo', true),
        ])
        const fallida = relaciones.find((item) => item.error)
        if (fallida) { jsonError(res, 500, 'No se pudo verificar relaciones activas del usuario.', fallida.error.message); return }
        if (relaciones.some((item) => (item.count ?? 0) > 0)) {
          jsonError(res, 409, 'El usuario lidera equipos o activadores vigentes. Reasigne el liderazgo antes de inhabilitarlo.')
          return
        }
      }

      try { await cambiarAcceso(adminSupabase, perfil.auth_user_id, habilitar) }
      catch (error) { jsonError(res, 500, error.message); return }

      const { error } = await adminSupabase.from('activadores').update(payload).eq('usuario_id', userId)
      if (error) {
        try { await cambiarAcceso(adminSupabase, perfil.auth_user_id, !habilitar) }
        catch (rollbackError) { console.error('[admin-api] No se pudo revertir el acceso.', sanitizeLogDetails(rollbackError)) }
        jsonError(res, 500, 'No se pudo cambiar el estado del usuario.', error.message)
        return
      }
      res.json({ ok: true, ...payload })
    }
  )

  app.get('/admin/users/:userId/eliminable', async (req, res) => {
    try { res.json({ eliminable: !(await tieneHistorial(adminSupabase, req.params.userId)) }) }
    catch (error) { jsonError(res, 500, error.message) }
  })

  app.delete(
    '/admin/users/:userId',
    requireAdminReauthentication,
    async (req, res) => {
      const userId = String(req.params.userId)

      const { data: perfil, error: perfilError } = await adminSupabase
        .from('activadores').select('usuario_id,auth_user_id,estado').eq('usuario_id', userId).maybeSingle()
      if (perfilError) { jsonError(res, 500, perfilError.message); return }
      if (!perfil) { jsonError(res, 404, 'No se encontro el usuario en activadores.'); return }
      if (perfil.estado !== 'inhabilitado') {
        jsonError(res, 409, 'El usuario esta activo. Debe inhabilitarse antes de eliminarlo.')
        return
      }

      let conHistorial
      try { conHistorial = await tieneHistorial(adminSupabase, userId) }
      catch (error) { jsonError(res, 500, error.message); return }
      if (conHistorial) {
        jsonError(res, 409, 'El usuario tiene historial (activaciones, equipos, viajes o eventos). Solo puede quedar inhabilitado.')
        return
      }

      const { error: historialError } = await adminSupabase.from('activador_equipo_historial').delete().eq('activador_id', userId)
      if (historialError) { jsonError(res, 500, 'No se pudo eliminar el usuario.', historialError.message); return }
      const { error: perfilDeleteError } = await adminSupabase.from('activadores').delete().eq('usuario_id', userId)
      if (perfilDeleteError) { jsonError(res, 500, 'No se pudo eliminar el usuario.', perfilDeleteError.message); return }

      if (perfil.auth_user_id) {
        const { error: authDeleteError } = await adminSupabase.auth.admin.deleteUser(perfil.auth_user_id)
        if (authDeleteError && !/user not found/i.test(authDeleteError.message ?? '')) {
          jsonError(res, 500, 'Se elimino el perfil, pero no la cuenta de acceso. Reintente o eliminela en Supabase Auth.', authDeleteError.message)
          return
        }
      }

      res.json({ ok: true, message: 'Usuario eliminado.' })
    }
  )
}
