import assert from 'node:assert/strict'
import test from 'node:test'
import { seedTables, startPortal, TOKENS, IDS, PLAZAS } from './helpers/portalApp.mjs'
import { APP_BUILD_MINIMO, URL_TIENDA_APP } from '../server/versionApp.js'

async function conPortal(fn, tables) {
  const portal = await startPortal(tables)
  try {
    await fn(portal)
  } finally {
    await portal.close()
  }
}

test('auth: sin token, token invalido, perfil inactivo y activador raso reciben 401', () =>
  conPortal(async ({ get }) => {
    assert.equal((await get('/portal/plazas')).status, 401)
    assert.equal((await get('/portal/plazas', 'tok-falso')).status, 401)
    assert.equal((await get('/portal/plazas', TOKENS.inactivo)).status, 401)
    assert.equal((await get('/portal/plazas', TOKENS.activador)).status, 401)
  }))

test('auth: administrador, lider y banco acceden a /portal', () =>
  conPortal(async ({ get }) => {
    for (const token of [TOKENS.admin, TOKENS.lider, TOKENS.banco]) {
      const response = await get('/portal/plazas', token)
      assert.equal(response.status, 200)
      assert.deepEqual((await response.json()).plazas, [{ id: 'p1', nombre: 'La Paz' }])
    }
  }))

test('GET /portal/me devuelve el perfil sin auth_user_id y con roles', () =>
  conPortal(async ({ get }) => {
    const { profile } = await (await get('/portal/me', TOKENS.lider)).json()
    assert.equal(profile.usuario_id, IDS.lider)
    assert.ok(!('auth_user_id' in profile))
    assert.deepEqual(profile.roles, ['lider'])
  }))

test('GET /portal/me resuelve perfil y roles con una sola consulta', () =>
  conPortal(async ({ get, supabase }) => {
    assert.equal((await get('/portal/me', TOKENS.lider)).status, 200)
    assert.deepEqual(supabase.calls.from, ['activadores'])
  }))

test('/admin: exige Bearer de administrador; otros esquemas y lideres reciben 401/403', () =>
  conPortal(async ({ get, base }) => {
    assert.equal((await get('/admin/healthz')).status, 401)
    assert.equal((await get('/admin/healthz', TOKENS.lider)).status, 403)
    assert.equal((await get('/admin/healthz', TOKENS.admin)).status, 200)
    const otroEsquema = await fetch(`${base}/admin/healthz`, { headers: { Authorization: 'Token abc' } })
    assert.equal(otroEsquema.status, 401)
  }))

test('administrador por activador_roles: accede a /admin y ve todo el alcance aunque su rol principal sea lider', () => {
  const tables = seedTables()
  tables.activador_roles.push({ usuario_id: IDS.lider, rol: 'administrador' })
  return conPortal(async ({ get }) => {
    assert.equal((await get('/admin/healthz', TOKENS.lider)).status, 200)
    const { profile } = await (await get('/portal/me', TOKENS.lider)).json()
    assert.deepEqual(profile.roles, ['lider', 'administrador'])
    const { activations } = await (await get('/portal/activations/export-rows', TOKENS.lider)).json()
    assert.equal(activations.length, 6)
  }, tables)
})

test('roles: el acceso sale de activador_roles, no del rol principal', () => {
  const tables = seedTables()
  tables.activador_roles.push({ usuario_id: IDS.activador, rol: 'lider' })
  tables.activadores.find((p) => p.usuario_id === IDS.ajeno).lider_id = IDS.activador
  tables.activador_roles = tables.activador_roles.filter((r) => r.usuario_id !== IDS.liderAjeno)
  tables.activador_roles.push({ usuario_id: IDS.liderAjeno, rol: 'activador' })
  return conPortal(async ({ get }) => {
    const { profile } = await (await get('/portal/me', TOKENS.activador)).json()
    assert.equal(profile.rol, 'activador')
    assert.deepEqual(profile.roles, ['activador', 'lider'])
    const { users } = await (await get('/portal/users', TOKENS.activador)).json()
    assert.ok(users.some((u) => u.usuario_id === IDS.ajeno))
    assert.ok(!users.some((u) => [IDS.lider, IDS.admin, IDS.banco].includes(u.usuario_id)))
  }, tables)
})

test('roles: un rol principal de portal sin su fila en activador_roles no da acceso', () => {
  const tables = seedTables()
  tables.activador_roles = tables.activador_roles.filter((r) => r.usuario_id !== IDS.lider)
  tables.activador_roles.push({ usuario_id: IDS.lider, rol: 'activador' })
  return conPortal(async ({ get }) => {
    assert.equal((await get('/portal/plazas', TOKENS.lider)).status, 401)
  }, tables)
})

test('banco: en usuarios ve a quien tiene rol activador aunque su rol principal sea otro', () => {
  const tables = seedTables()
  tables.activador_roles.push({ usuario_id: IDS.liderAjeno, rol: 'activador' })
  return conPortal(async ({ get }) => {
    const { users } = await (await get('/portal/users', TOKENS.banco)).json()
    assert.deepEqual(users.map((u) => u.usuario_id).sort(), [IDS.activador, IDS.ajeno, IDS.liderAjeno].sort())
    assert.ok(users.every((u) => !('activador_roles' in u)))
  }, tables)
})

test('GET /portal/activations/export-rows: cuenta filas segun alcance y filtros', () =>
  conPortal(async ({ get }) => {
    const contar = async (query, token) => {
      const response = await get(`/portal/activations/export-rows${query}`, token)
      assert.equal(response.status, 200)
      return (await response.json()).activations.length
    }
    assert.equal(await contar('', TOKENS.admin), 6)
    assert.equal(await contar('', TOKENS.lider), 3)
    assert.equal(await contar('?fechaDesde=2026-10-04&fechaHasta=2026-10-05', TOKENS.admin), 2)
    assert.equal(await contar(`?plaza=${PLAZAS.laPaz}`, TOKENS.admin), 4)
    assert.equal(await contar('?municipio=1', TOKENS.admin), 3)
  }))

test('GET /portal/users: el lider solo ve a su equipo', () =>
  conPortal(async ({ get }) => {
    const { users } = await (await get('/portal/users', TOKENS.lider)).json()
    assert.deepEqual(
      users.map((user) => user.usuario_id),
      [IDS.activador],
    )
  }))

const viaje = {
  municipio_id: 5,
  nota: 'Feria',
  inicio: '2026-10-30T13:00:00.000Z',
  fin: '2026-10-31T03:59:00.000Z',
}

test('POST /admin/viajes: crea un viaje por activador activo y rechaza el lote si alguno esta inactivo', () =>
  conPortal(async ({ post, supabase }) => {
    const ok = await post('/admin/viajes', TOKENS.admin, { ...viaje, activador_ids: [IDS.lider, IDS.activador] })
    assert.equal(ok.status, 201)
    assert.deepEqual(supabase.tables.viajes.map((v) => v.activador_id), [IDS.lider, IDS.activador])
    assert.equal(supabase.tables.viajes[0].creado_por, IDS.admin)

    const rechazado = await post('/admin/viajes', TOKENS.admin, { ...viaje, activador_ids: [IDS.activador, IDS.inactivo] })
    assert.equal(rechazado.status, 400)
    assert.equal(supabase.tables.viajes.length, 2)
  }))

test('/movil/version es publico y devuelve el build minimo de la app', () =>
  conPortal(async ({ get }) => {
    const version = await get('/movil/version')
    assert.equal(version.status, 200)
    assert.deepEqual(await version.json(), { build_minimo: APP_BUILD_MINIMO, url_tienda: URL_TIENDA_APP })
  }))
