import test from 'node:test'
import assert from 'node:assert/strict'
import { formatearDiaMes, formatearFechaHora, formatearHora } from '../src/lib/fechas.js'

test('las fechas se muestran en hora de Bolivia sin importar la zona del equipo', () => {
  assert.match(formatearFechaHora('2026-12-24T03:30:00Z'), /^23\/12\/26, 11:30/)
  assert.equal(formatearDiaMes('2026-12-24T03:30:00Z'), '23/12')
  assert.equal(formatearHora('2026-12-24T03:30:05Z'), '23:30:05')
})

test('una fecha vacia o invalida no rompe la pantalla', () => {
  assert.equal(formatearFechaHora(null), '-')
  assert.equal(formatearFechaHora('sin fecha'), 'sin fecha')
})
