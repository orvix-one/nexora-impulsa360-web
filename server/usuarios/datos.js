// @ts-check
// Users data: profile, roles and team links, plus the lifecycle rules (disabled users keep their login but banned; only users without history can be deleted).
import { normalizeText, foldText } from '../../shared/text.js'
import { nombresMunicipios } from '../viajes.js'

/** @typedef {import('../platform/supabase.js').Db} Db */

export const COLUMNAS_USUARIO_PORTAL = 'usuario_id,auth_user_id,nombre,email,plaza,plaza_base,plaza_id,estado,rol,lider_id,equipo_id,organizacion_pendiente'
export const COLUMNAS_USUARIO_ADMIN = `${COLUMNAS_USUARIO_PORTAL},inhabilitado_at,motivo_inhabilitacion`

/** Columns that make a profile part of the record. Its own team-membership rows are not history. */
export const REFERENCIAS_HISTORIAL = Object.freeze([
  ['activaciones', 'usuario_id'],
  ['activaciones', 'lider_id_registro'],
  ['activador_equipo_historial', 'autorizado_por'],
  ['equipo_lider_historial', 'lider_id'],
  ['equipo_lider_historial', 'autorizado_por'],
  ['equipos', 'lider_actual_id'],
  ['activadores', 'lider_id'],
  ['viajes', 'activador_id'],
  ['viajes', 'creado_por'],
  ['eventos', 'creado_por'],
  ['evento_activadores', 'activador_id'],
  ['evento_activadores', 'agregado_por'],
  ['lugares', 'creado_por'],
  ['facturadores', 'usuario_id'],
  ['notificaciones', 'usuario_objetivo_id'],
])

const BAN_INDEFINIDO = '876000h'

/**
 * @param {Db} db Service-role client.
 * @param {string} usuarioId
 * @returns {Promise<boolean>}
 */
export async function tieneHistorial(db, usuarioId) {
  // Table names come from a runtime list, which the generated per-table types cannot check.
  const dbSinTipos = /** @type {import('@supabase/supabase-js').SupabaseClient} */ (/** @type {unknown} */ (db))
  const conteos = await Promise.all(REFERENCIAS_HISTORIAL.map(([tabla, columna]) =>
    dbSinTipos.from(tabla).select(columna, { count: 'exact', head: true }).eq(columna, usuarioId)))
  const fallido = conteos.find((item) => item.error)
  if (fallido) throw new Error(`No se pudo verificar el historial del usuario: ${fallido.error?.message}`)
  return conteos.some((item) => (item.count ?? 0) > 0)
}

/**
 * Banning revokes refresh tokens, so a disabled user is signed out within one access-token lifetime.
 * @param {Db} db Service-role client.
 * @param {string} authUserId
 * @param {boolean} habilitado
 */
export async function cambiarAcceso(db, authUserId, habilitado) {
  const { error } = await db.auth.admin.updateUserById(authUserId, { ban_duration: habilitado ? 'none' : BAN_INDEFINIDO })
  if (error) throw new Error(`No se pudo ${habilitado ? 'habilitar' : 'bloquear'} el acceso: ${error.message}`)
}

/** @param {Db} db */
export async function adjuntarRoles(db, users) {
  if (!users.length) return users
  const { data, error } = await db.from('activador_roles')
    .select('usuario_id,rol').in('usuario_id', users.map((user) => user.usuario_id))
  if (error) throw error
  return users.map((user) => {
    const roles = (data ?? []).filter((row) => row.usuario_id === user.usuario_id).map((row) => row.rol)
    return { ...user, roles: roles.length ? roles : [user.rol] }
  })
}

/** @param {Db} db */
export async function sincronizarRoles(db, userId, roles) {
  if (roles.length) {
    const { error } = await db.from('activador_roles')
      .upsert(roles.map((rol) => ({ usuario_id: userId, rol })), { onConflict: 'usuario_id,rol' })
    if (error) throw error
  }
  let query = db.from('activador_roles').delete().eq('usuario_id', userId)
  if (roles.length) query = query.not('rol', 'in', `(${roles.join(',')})`)
  const { error } = await query
  if (error) throw error
}

/** @param {Db} db */
export async function sincronizarEquiposFacturador(db, userId, nombre, teamIds, hasFacturadorRole) {
  const normalizedIds = [...new Set((teamIds ?? []).map(normalizeText).filter(Boolean))]
  const { data: linkedBiller, error: linkedError } = await db.from('facturadores')
    .select('id').eq('usuario_id', userId).maybeSingle()
  if (linkedError) throw linkedError

  if (!hasFacturadorRole) {
    if (linkedBiller) {
      const { error } = await db.from('facturadores')
        .update({ usuario_id: null }).eq('id', linkedBiller.id).eq('usuario_id', userId)
      if (error) throw error
    }
    return
  }

  const { data: role, error: roleError } = await db.from('activador_roles')
    .select('usuario_id').eq('usuario_id', userId).eq('rol', 'facturador').maybeSingle()
  if (roleError) throw roleError
  if (!role) throw new Error('El usuario debe tener rol facturador para asignar equipos facturados.')

  let biller = linkedBiller
  if (!biller) {
    const { data: selectedTeams, error: selectedTeamsError } = normalizedIds.length
      ? await db.from('equipos').select('facturador_id').in('id', normalizedIds)
      : { data: [], error: null }
    if (selectedTeamsError) throw selectedTeamsError
    const existingBillerIds = [...new Set((selectedTeams ?? []).map((team) => team.facturador_id).filter(Boolean))]
    if (existingBillerIds.length === 1) {
      const { data: availableBiller, error: availableError } = await db.from('facturadores')
        .select('id').eq('id', existingBillerIds[0]).is('usuario_id', null).maybeSingle()
      if (availableError) throw availableError
      if (availableBiller) {
        const { data: linked, error: linkError } = await db.from('facturadores')
          .update({ usuario_id: userId, nombre }).eq('id', availableBiller.id).is('usuario_id', null)
          .select('id').single()
        if (linkError) throw linkError
        biller = linked
      }
    }
  }
  if (!biller) {
    const codigo = `USR-${userId}`
    const { data: reusable, error: reusableError } = await db.from('facturadores')
      .select('id').eq('codigo', codigo).is('usuario_id', null).maybeSingle()
    if (reusableError) throw reusableError
    if (reusable) {
      const { data: linked, error: linkError } = await db.from('facturadores')
        .update({ usuario_id: userId, nombre }).eq('id', reusable.id).is('usuario_id', null)
        .select('id').single()
      if (linkError) throw linkError
      biller = linked
    } else {
      const { data: created, error: createError } = await db.from('facturadores').insert({
        codigo,
        nombre,
        usuario_id: userId,
      }).select('id').single()
      if (createError) throw createError
      biller = created
    }
  } else {
    const { error: nameError } = await db.from('facturadores')
      .update({ nombre }).eq('id', biller.id)
    if (nameError) throw nameError
  }

  const { data: currentTeams, error: currentError } = await db.from('equipos')
    .select('id').eq('facturador_id', biller.id)
  if (currentError) throw currentError
  const removedIds = (currentTeams ?? []).map((team) => team.id).filter((id) => !normalizedIds.includes(id))

  if (removedIds.length) {
    const { error } = await db.from('equipos')
      .update({ facturador_id: null }).in('id', removedIds).eq('facturador_id', biller.id)
    if (error) throw error
  }
  if (normalizedIds.length) {
    const { error } = await db.from('equipos')
      .update({ facturador_id: biller.id }).in('id', normalizedIds)
    if (error) throw error
  }
}

/** @param {Db} db */
export async function enriquecerConOrganizacion(db, users) {
  if (!users.length) return users
  const userIds = users.map((user) => user.usuario_id).filter(Boolean)

  const { data: memberships, error: membershipsError } = userIds.length
    ? await db.from('activador_equipo_historial').select('activador_id,equipo_id')
      .in('activador_id', userIds).is('fin', null)
    : { data: [], error: null }
  if (membershipsError) throw membershipsError
  const memberTeamsByUser = new Map()
  for (const user of users) if (user.equipo_id) memberTeamsByUser.set(user.usuario_id, new Set([user.equipo_id]))
  for (const row of memberships ?? []) {
    if (!memberTeamsByUser.has(row.activador_id)) memberTeamsByUser.set(row.activador_id, new Set())
    memberTeamsByUser.get(row.activador_id).add(row.equipo_id)
  }
  const teamIds = [...new Set([...memberTeamsByUser.values()].flatMap((ids) => [...ids]))]
  const now = new Date().toISOString()
  let [{ data: teams, error: teamsError }, { data: currentTrips, error: tripsError }] =
    await Promise.all([
      teamIds.length
        ? db.from('equipos').select('id,numero,nombre,facturador_id,lider_actual_id,plaza_id,activo').in('id', teamIds)
        : Promise.resolve({ data: [], error: null }),
      userIds.length
        ? db.from('viajes').select('id,activador_id,municipio_id,inicio,fin')
          .in('activador_id', userIds).lte('inicio', now).gt('fin', now).is('cancelado_at', null)
        : Promise.resolve({ data: [], error: null }),
    ])
  if (teamsError || tripsError) throw teamsError || tripsError

  const { data: ledTeams, error: ledTeamsError } = userIds.length
    ? await db.from('equipos')
      .select('id,numero,nombre,facturador_id,lider_actual_id,plaza_id,activo').in('lider_actual_id', userIds)
    : { data: [], error: null }
  if (ledTeamsError) throw ledTeamsError

  let linkedBillers = []
  if (userIds.length) {
    const linkedResult = await db.from('facturadores')
      .select('id,codigo,nombre,usuario_id').in('usuario_id', userIds)
    if (linkedResult.error) throw linkedResult.error
    linkedBillers = linkedResult.data ?? []
  }
  const linkedBillerIds = linkedBillers.map((item) => item.id)
  const { data: billedTeams, error: billedTeamsError } = linkedBillerIds.length
    ? await db.from('equipos')
      .select('id,numero,nombre,facturador_id,lider_actual_id,plaza_id,activo').in('facturador_id', linkedBillerIds)
    : { data: [], error: null }
  if (billedTeamsError) throw billedTeamsError
  teams = [...new Map([...(teams ?? []), ...(ledTeams ?? []), ...(billedTeams ?? [])].map((team) => [team.id, team])).values()]

  const facturadorIds = [...new Set((teams ?? []).map((team) => team.facturador_id).filter(Boolean))]
  const plazaIds = [...new Set((teams ?? []).map((team) => team.plaza_id).filter(Boolean))]
  const leaderIds = [...new Set((teams ?? []).map((team) => team.lider_actual_id).filter(Boolean))]
  const [{ data: billers, error: billersError }, { data: plazas, error: plazasError }, { data: leaders, error: leadersError }] = await Promise.all([
    facturadorIds.length
      ? db.from('facturadores').select('id,codigo,nombre').in('id', facturadorIds)
      : Promise.resolve({ data: [], error: null }),
    plazaIds.length
      ? db.from('plazas').select('id,nombre').in('id', plazaIds)
      : Promise.resolve({ data: [], error: null }),
    leaderIds.length
      ? db.from('activadores').select('usuario_id,nombre').in('usuario_id', leaderIds)
      : Promise.resolve({ data: [], error: null }),
  ])
  if (billersError || plazasError || leadersError) throw billersError || plazasError || leadersError
  const tripDestinations = await nombresMunicipios(db, (currentTrips ?? []).map((trip) => trip.municipio_id))

  const teamsById = new Map((teams ?? []).map((team) => [team.id, team]))
  const billersById = new Map([...(billers ?? []), ...linkedBillers].map((biller) => [biller.id, biller]))
  const billerByUser = new Map(linkedBillers.map((biller) => [biller.usuario_id, biller]))
  const plazasById = new Map((plazas ?? []).map((plaza) => [plaza.id, plaza]))
  const leadersById = new Map((leaders ?? []).map((leader) => [leader.usuario_id, leader]))
  const tripByUser = new Map((currentTrips ?? []).map((trip) => [trip.activador_id, trip]))
  return users.map((user) => {
    const team = teamsById.get(user.equipo_id)
    const biller = billersById.get(team?.facturador_id)
    const trip = tripByUser.get(user.usuario_id)
    const teamPlaza = plazasById.get(team?.plaza_id)
    const assignedTeams = (teams ?? []).filter((item) => item.lider_actual_id === user.usuario_id)
    const userBiller = billerByUser.get(user.usuario_id)
    const billedUserTeams = userBiller
      ? (teams ?? []).filter((item) => item.facturador_id === userBiller.id)
      : []
    const assignedBiller = billersById.get(assignedTeams[0]?.facturador_id)
    const userTeams = new Map()
    const addTeam = (item, rol) => {
      if (!item) return
      const entry = userTeams.get(item.id) ?? {
        id: item.id,
        numero: item.numero,
        nombre: item.nombre,
        plaza: plazasById.get(item.plaza_id)?.nombre ?? null,
        activo: item.activo !== false,
        principal: item.id === user.equipo_id,
        lider_nombre: leadersById.get(item.lider_actual_id)?.nombre ?? null,
        roles: [],
      }
      if (!entry.roles.includes(rol)) entry.roles.push(rol)
      userTeams.set(item.id, entry)
    }
    for (const id of memberTeamsByUser.get(user.usuario_id) ?? []) addTeam(teamsById.get(id), 'activador')
    assignedTeams.forEach((item) => addTeam(item, 'lider'))
    billedUserTeams.forEach((item) => addTeam(item, 'facturador'))
    return {
      ...user,
      plaza_base: user.plaza_base ?? user.plaza ?? null,
      viaje_vigente: trip ? { id: trip.id, destino: tripDestinations.get(trip.municipio_id) ?? null, inicio: trip.inicio, fin: trip.fin } : null,
      plaza_id: team?.plaza_id ?? null,
      plaza_nombre: teamPlaza?.nombre ?? user.plaza_base ?? user.plaza ?? null,
      equipo_numero: team?.numero ?? null,
      equipo_nombre: team?.nombre ?? null,
      equipos_asignados: assignedTeams.map((item) => ({
        id: item.id,
        numero: item.numero,
        nombre: item.nombre,
        plaza: plazasById.get(item.plaza_id)?.nombre ?? null,
        facturador: billersById.get(item.facturador_id)?.nombre ?? null,
        activo: item.activo,
      })),
      equipos_facturados: billedUserTeams.map((item) => ({
        id: item.id,
        numero: item.numero,
        nombre: item.nombre,
        plaza: plazasById.get(item.plaza_id)?.nombre ?? null,
        activo: item.activo,
      })),
      equipos: [...userTeams.values()].sort((a, b) => Number(b.principal) - Number(a.principal) || Number(a.numero) - Number(b.numero)),
      lider_id: team?.lider_actual_id ?? user.lider_id ?? null,
      lider_nombre: leadersById.get(team?.lider_actual_id ?? user.lider_id)?.nombre ?? null,
      facturador_id: userBiller?.id ?? biller?.id ?? assignedBiller?.id ?? null,
      facturador_codigo: userBiller?.codigo ?? biller?.codigo ?? assignedBiller?.codigo ?? null,
      facturador_nombre: userBiller?.nombre ?? biller?.nombre ?? assignedBiller?.nombre ?? null,
    }
  })
}

/** @param {Db} db */
export async function resolverEquipoDelLider(db, leaderId, plaza) {
  try {
    const normalizedPlaza = foldText(plaza)
    if (!normalizedPlaza) return null
    const { data: plazaRow, error: plazaError } = await db.from('plazas')
      .select('id').eq('nombre_normalizado', normalizedPlaza).maybeSingle()
    if (plazaError || !plazaRow) return null
    let query = db.from('equipos').select('id').eq('activo', true).eq('plaza_id', plazaRow.id)
    query = leaderId ? query.eq('lider_actual_id', leaderId) : query.eq('nombre', 'Equipo sin asignar')
    const { data, error } = await query.order('numero').limit(1).maybeSingle()
    return error ? null : data?.id ?? null
  } catch {
    return null
  }
}

/** @param {Db} db */
export async function sincronizarEquiposLider(db, leaderId, teamIds) {
  const normalizedIds = [...new Set((teamIds ?? []).map(normalizeText).filter(Boolean))]
  const { error } = await db.rpc('asignar_equipos_lider', {
    p_lider_id: leaderId,
    p_equipo_ids: normalizedIds,
    p_inicio: new Date().toISOString(),
    p_motivo: 'Actualizacion administrativa de usuario',
  })
  if (error) throw error
}

/** @param {Db} db */
export async function sincronizarEquiposActivador(db, userId, teamIds) {
  const normalizedIds = [...new Set((teamIds ?? []).map(normalizeText).filter(Boolean))]
  const { error } = await db.rpc('asignar_equipos_activador', {
    p_activador_id: userId,
    p_equipo_ids: normalizedIds,
    p_inicio: new Date().toISOString(),
    p_motivo: 'Actualizacion administrativa de usuario',
  })
  if (error) throw error
}

/** @param {Db} db */
export async function descartarUsuarioCreado(db, userId) {
  await db.from('activador_equipo_historial').delete().eq('activador_id', userId)
  await db.from('activadores').delete().eq('usuario_id', userId)
  await db.auth.admin.deleteUser(userId)
}
