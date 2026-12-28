import assert from 'node:assert/strict'
import test from 'node:test'
import { filtrosAQuery, filtrosDesdeQuery, mismosFiltros } from '../src/lib/filtrosActivaciones.js'

const PLAZA = 'ba398c33-abf5-4028-ae31-372b8247ca78'

test('filters survive the URL round trip', () => {
  const query = { desde: '2026-12-21', hasta: '2026-12-22', impulsador: 'Mario Luis', plaza: PLAZA, municipio: '34' }
  const filtros = filtrosDesdeQuery(query)
  assert.deepEqual(filtros, { fechaDesde: '2026-12-21', fechaHasta: '2026-12-22', impulsador: 'Mario Luis', plaza: PLAZA, municipio: 34 })
  assert.deepEqual(filtrosAQuery(filtros), query)
})

test('invalid or missing parameters become empty filters', () => {
  const vacios = filtrosDesdeQuery({})
  assert.deepEqual(filtrosAQuery(vacios), {})
  const invalidos = filtrosDesdeQuery({ desde: '21/12/2026', hasta: null, plaza: 'La Paz', municipio: '-1' })
  assert.ok(mismosFiltros(invalidos, vacios))
})

test('a repeated parameter uses its first value', () => {
  assert.equal(filtrosDesdeQuery({ impulsador: ['Mario', 'Ana'] }).impulsador, 'Mario')
})
