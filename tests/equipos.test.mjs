import assert from 'node:assert/strict'
import test from 'node:test'
import { filtrarEquipos, validarEquipo } from '../src/lib/equipos.js'
import { enlaceActivo, navegacionPara } from '../src/lib/navegacion.js'

const equipos = [
  { id: 'a', numero: 4, plaza_id: 'lp', lider_actual_id: 'carla' },
  { id: 'b', numero: 14, plaza_id: 'sc', lider_actual_id: null },
]
const nombre = (id) => (id === 'carla' ? 'Carla Méndez' : 'Sin lider')
const ids = (filtros) => filtrarEquipos(equipos, filtros, nombre).map((e) => e.id)

test('filtra equipos por número exacto, líder sin tildes y plaza', () => {
  assert.deepEqual(ids({ texto: '#4' }), ['a'])
  assert.deepEqual(ids({ texto: 'mendez' }), ['a'])
  assert.deepEqual(ids({ plazaId: 'sc' }), ['b'])
  assert.deepEqual(ids({ texto: 'mendez', plazaId: 'sc' }), [])
  assert.deepEqual(ids({}), ['a', 'b'])
})

test('valida número, plaza y duplicados', () => {
  assert.match(validarEquipo({ numero: 0, plaza_id: 'lp' }, equipos), /Número/)
  assert.match(validarEquipo({ numero: 5, plaza_id: '' }, equipos), /Plaza/)
  assert.match(validarEquipo({ numero: 4, plaza_id: 'lp' }, equipos), /Ya existe/)
  assert.equal(validarEquipo({ numero: 4, plaza_id: 'lp' }, equipos, 'a'), '')
})

test('la navegación oculta lo de administrador y marca las subrutas', () => {
  const enlaces = navegacionPara(false).flatMap((g) => g.enlaces.map((e) => e.to))
  assert.deepEqual(enlaces, ['/activaciones', '/metricas', '/activadores'])
  assert.equal(enlaceActivo('/eventos/123', '/eventos'), true)
  assert.equal(enlaceActivo('/equipos', '/eventos'), false)
})
