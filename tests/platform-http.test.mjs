import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import test from 'node:test'
import { sign, verify } from '../server/platform/signedLinks.js'
import { jsonError } from '../server/platform/http/errors.js'
import { createRateLimiter } from '../server/platform/http/rateLimit.js'
import { startPortal, TOKENS } from './helpers/portalApp.mjs'

function fakeRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) { this.headers[name] = value },
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
  }
}

test('CORS: rechaza un origen ajeno, permite uno de la lista y responde el preflight', async () => {
  const portal = await startPortal()
  try {
    const ajeno = await fetch(`${portal.base}/healthz`, { headers: { Origin: 'https://evil.example' } })
    assert.equal(ajeno.status, 403)

    const propio = await fetch(`${portal.base}/healthz`, { headers: { Origin: 'http://localhost:5173' } })
    assert.equal(propio.status, 200)
    assert.equal(propio.headers.get('access-control-allow-origin'), 'http://localhost:5173')

    const preflight = await fetch(`${portal.base}/healthz`, { method: 'OPTIONS', headers: { Origin: 'http://localhost:5173' } })
    assert.equal(preflight.status, 204)
    assert.equal(preflight.headers.get('x-frame-options'), 'DENY')
    assert.match(preflight.headers.get('content-security-policy'), /frame-ancestors 'none'/)
  } finally {
    await portal.close()
  }
})

test('enlaces firmados: el token es el HMAC de las partes unidas por "|" y no sirve para otras partes', () => {
  const esperado = crypto.createHmac('sha256', 's').update('a|principal|ruta.jpg', 'utf8').digest('hex')
  assert.equal(sign('s', 'a', 'principal', 'ruta.jpg'), esperado)
  assert.equal(verify('s', esperado, 'a', 'principal', 'ruta.jpg'), true)
  assert.equal(verify('s', esperado, 'a', 'cash-in', 'ruta.jpg'), false)
  assert.equal(verify('s', 'no-hex', 'a', 'principal', 'ruta.jpg'), false)
})

test('jsonError: un 5xx oculta el mensaje y devuelve requestId', () => {
  const res = fakeRes()
  jsonError(res, 500, 'detalle interno')
  assert.equal(res.statusCode, 500)
  assert.equal(res.body.error, 'Error interno del servidor.')
  assert.ok(res.body.requestId)
})

test('rate limit: al superar el máximo responde 429 con Retry-After', () => {
  const limitar = createRateLimiter({ windowMs: 60_000, maxRequests: 2 }, () => 'k')
  let pasaron = 0
  const res = fakeRes()
  for (let i = 0; i < 3; i++) limitar({}, res, () => { pasaron += 1 })
  assert.equal(pasaron, 2)
  assert.equal(res.statusCode, 429)
  assert.ok(Number(res.headers['Retry-After']) >= 1)
})

test('una ruta async que lanza un error responde 500 genérico con requestId', async () => {
  const portal = await startPortal()
  const from = portal.supabase.from.bind(portal.supabase)
  portal.supabase.from = (table) => {
    if (table === 'municipios') throw new Error('fallo de prueba')
    return from(table)
  }
  const consoleError = console.error
  console.error = () => {}
  try {
    const response = await portal.get('/admin/municipios', TOKENS.admin)
    assert.equal(response.status, 500)
    const body = await response.json()
    assert.equal(body.error, 'Error interno del servidor.')
    assert.ok(body.requestId)
  } finally {
    console.error = consoleError
    await portal.close()
  }
})
