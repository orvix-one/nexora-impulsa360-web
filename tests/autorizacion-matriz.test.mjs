// Role × endpoint matrix: every registered route must be classified here, so a new route cannot ship without an access decision.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createAdminApiApp } from '../server/app.js'
import { exigirAlcance } from '../server/alcance.js'
import { ACT, IDS, TEST_ENV, TOKENS, startPortal } from './helpers/portalApp.mjs'

const CLASES = {
  publica: ['GET /healthz', 'GET /movil/version'],
  evidencia: ['GET /evidencia/:activacionId/:tipo/:token'],
  cron: ['GET /cron/respaldo-db', 'GET /cron/archivar-fotos'],
  movil: ['POST /movil/fotos/subida', 'POST /movil/fotos/lectura'],
  'portal-catalogo': ['GET /portal/me', 'GET /portal/plazas', 'GET /portal/municipios'],
  'portal-datos': [
    'GET /portal/users',
    'GET /portal/activations/page',
    'GET /portal/metrics/activations',
    'GET /portal/metrics/eventos',
    'GET /portal/activations/export-rows',
    'GET /portal/activations/:id',
  ],
  admin: [
    'GET /admin/healthz',
    'GET /admin/municipios',
    'GET /admin/viajes',
    'POST /admin/viajes',
    'POST /admin/viajes/:viajeId/cancelar',
    'GET /admin/lugares/buscar',
    'GET /admin/lugares',
    'POST /admin/lugares',
    'PATCH /admin/lugares/:lugarId',
    'DELETE /admin/lugares/:lugarId',
    'GET /admin/eventos',
    'GET /admin/eventos/:eventoId',
    'POST /admin/eventos',
    'POST /admin/eventos/:eventoId/activadores',
    'POST /admin/eventos/:eventoId/finalizar',
    'POST /admin/eventos/:eventoId/cancelar',
    'GET /admin/plaza-municipios',
    'GET /admin/municipios/:municipioId/conversion',
    'POST /admin/municipios/:municipioId/convertir-en-plaza',
    'GET /admin/users',
    'POST /admin/users',
    'POST /admin/users/:userId/reset-password',
    'GET /admin/organization-options',
    'GET /admin/teams',
    'GET /admin/teams/:teamId',
    'POST /admin/teams',
    'PATCH /admin/teams/:teamId',
    'DELETE /admin/teams/:teamId',
    'GET /admin/plazas',
    'PATCH /admin/plazas/:plazaId',
    'PATCH /admin/users/:userId',
    'PATCH /admin/users/:userId/status',
    'PUT /admin/activaciones/:activacionId/fotos/:tipo',
    'PATCH /admin/activaciones/:activacionId',
    'GET /admin/users/:userId/eliminable',
    'DELETE /admin/users/:userId',
    'GET /admin/storage/summary',
    'DELETE /admin/activaciones/:activacionId',
    'GET /admin/notifications',
    'POST /admin/notifications',
  ],
}

// 'pasa': neither 401 nor 403; 'autenticado': not 401 (the handler may still reject the resource).
const DENEGADO = new Set([401, 403])
const ESPERADO = {
  publica: { sin: 200 },
  evidencia: { sin: 404 },
  cron: { sin: 401, admin: 401 },
  movil: { sin: 401, inactivo: 401, activador: 'autenticado' },
  'portal-catalogo': { sin: 401, activador: 401, inactivo: 401, lider: 200, banco: 200, admin: 200 },
  'portal-datos': { sin: 401, activador: 401, inactivo: 401, lider: 200, banco: 200, admin: 200 },
  admin: { sin: 401, activador: 401, inactivo: 401, lider: 403, banco: 403, admin: 'pasa' },
}

function rutasRegistradas() {
  const app = createAdminApiApp({ env: TEST_ENV, adminSupabase: {}, r2: null, r2Respaldos: null })
  return app.router.stack
    .filter((layer) => layer.route)
    .flatMap((layer) => Object.keys(layer.route.methods).map((method) => `${method.toUpperCase()} ${layer.route.path}`))
}

function concretar(ruta) {
  return ruta
    .replace(':id', ACT.f1)
    .replace(':tipo', 'principal')
    .replace(':token', 'token-invalido')
    .replace(/:[A-Za-z]+/g, ACT.f1)
}

async function pedir(base, ruta, token) {
  const [method, path] = concretar(ruta).split(' ')
  const headers = token ? { Authorization: `Bearer ${token}` } : {}
  if (method === 'GET') return fetch(`${base}${path}`, { headers })
  return fetch(`${base}${path}`, { method, headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}' })
}

test('cada ruta registrada tiene una clase de acceso, y la tabla no nombra rutas inexistentes', () => {
  const clasificadas = Object.values(CLASES).flat()
  const registradas = rutasRegistradas()
  assert.deepEqual(registradas.filter((r) => !clasificadas.includes(r)), [], 'rutas sin clasificar')
  assert.deepEqual(clasificadas.filter((r) => !registradas.includes(r)), [], 'rutas clasificadas que ya no existen')
})

for (const [clase, rutas] of Object.entries(CLASES)) {
  test(`matriz de acceso: ${clase}`, async () => {
    const consoleError = console.error
    console.error = () => {}
    try {
      for (const ruta of rutas) {
        const portal = await startPortal()
        try {
          for (const [actor, esperado] of Object.entries(ESPERADO[clase])) {
            const token = actor === 'sin' ? null : TOKENS[actor]
            const { status } = await pedir(portal.base, ruta, token)
            if (esperado === 'pasa') assert.ok(!DENEGADO.has(status), `${ruta} como ${actor}: ${status}`)
            else if (esperado === 'autenticado') assert.notEqual(status, 401, `${ruta} como ${actor}`)
            else assert.equal(status, esperado, `${ruta} como ${actor}`)
          }
        } finally {
          await portal.close()
        }
      }
    } finally {
      console.error = consoleError
    }
  })
}

test('banco ve todas las activaciones, pero en usuarios solo activadores', async () => {
  const portal = await startPortal()
  try {
    const pagina = await (await portal.get('/portal/activations/page', TOKENS.banco)).json()
    assert.equal(pagina.total, 6)
    const exportacion = await (await portal.get('/portal/activations/export-rows', TOKENS.banco)).json()
    assert.equal(exportacion.activations.length, 6)
    const metricas = await (await portal.get('/portal/metrics/activations', TOKENS.banco)).json()
    assert.equal(metricas.activations.length, 6)
    const { users } = await (await portal.get('/portal/users', TOKENS.banco)).json()
    assert.deepEqual(users.map((u) => u.usuario_id).sort(), [IDS.activador, IDS.ajeno].sort())
  } finally {
    await portal.close()
  }
})

test('un usuario del portal con un rol sin alcance recibe 403 en los datos', async () => {
  const middleware = exigirAlcance({}, (res, status, message) => res.status(status).json({ error: message }))
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this },
    json() { return this },
  }
  const req = { user: { usuario_id: IDS.activador, isAdmin: false, roles: ['facturador'] } }
  let siguio = false
  await middleware(req, res, () => { siguio = true })
  assert.equal(siguio, false)
  assert.equal(res.statusCode, 403)
  assert.equal(req.alcance, undefined)
})
