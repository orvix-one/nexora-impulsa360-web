import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { COLUMNAS_EXCEL } from '../src/lib/reportes/excel.js'
import { seccionesDetalle } from '../src/lib/activaciones/detalle.js'
import { ACTIVATION_EDITABLE_FIELDS } from '../server/activaciones/rules.js'

const serverSource = readFileSync(new URL('../server/activaciones/routes.js', import.meta.url), 'utf8')

test('el Excel agrega Créditos y Remesas tras las columnas de error', () => {
  const headers = COLUMNAS_EXCEL.map(([header]) => header)
  assert.ok(headers.indexOf('Créditos') > headers.indexOf('Descripción del Error'))
  assert.equal(headers.indexOf('Remesas'), headers.indexOf('Créditos') + 1)
  const valor = (header, fila) => COLUMNAS_EXCEL.find(([h]) => h === header)[1](fila, {})
  assert.deepEqual([valor('Créditos', { creditos: true }), valor('Remesas', {})], ['Si', 'No'])
})

test('el detalle muestra creditos y remesas de forma explícita y sin duplicados', () => {
  const campos = seccionesDetalle({ id: 'a1', creditos: true, remesas: null }).flatMap(({ fields }) => fields)
  const valores = (key) => campos.filter((campo) => campo.key === key).map(({ value }) => value)
  assert.deepEqual([valores('creditos'), valores('remesas')], [[true], [false]])
})

test('PATCH permite editar creditos y remesas como booleanos con elegibilidad', () => {
  assert.ok(ACTIVATION_EDITABLE_FIELDS.has('creditos'))
  assert.ok(ACTIVATION_EDITABLE_FIELDS.has('remesas'))
  assert.match(serverSource, /'creditos', 'remesas'/)
  assert.match(serverSource, /isCreditosEligible/)
  assert.match(serverSource, /isRemesasEligible/)
})
