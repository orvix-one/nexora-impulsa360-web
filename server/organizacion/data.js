// @ts-check

/** @param {import('../platform/supabase.js').Db} db */
export async function cargarOpcionesOrganizacion(db) {
  const [plazasResult, teamsResult, billersResult] = await Promise.all([
    db.from('plazas').select('id,nombre,nombre_normalizado,activa').eq('activa', true).order('nombre'),
    db.from('equipos').select('id,numero,nombre,facturador_id,plaza_id,lider_actual_id,activo').order('numero'),
    db.from('facturadores').select('id,codigo,nombre,usuario_id,activo').eq('activo', true).order('nombre'),
  ])
  const firstError = plazasResult.error || teamsResult.error || billersResult.error
  if (firstError) throw firstError
  return {
    plazas: plazasResult.data ?? [],
    equipos: teamsResult.data ?? [],
    facturadores: billersResult.data ?? [],
  }
}
