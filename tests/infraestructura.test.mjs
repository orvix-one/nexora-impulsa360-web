import test from 'node:test'
import assert from 'node:assert/strict'
import { estimarCapacidad, R2_FREE_PLAN_STORAGE_BYTES, resolverLimiteBaseDatos } from '../server/infraestructura/rules.js'

const USO = {
  activaciones: 100,
  activacionesConFoto: 50,
  baseDatosBytes: 1000,
  limiteBaseDatosBytes: 3000,
  fotosBytes: 500,
  respaldosBytes: 0,
}

test('la capacidad sale del limite que se llena primero', () => {
  assert.deepEqual(estimarCapacidad(USO), { activaciones_restantes: 200, limite: 'database', bytes_por_foto: 10 })
  const casiLleno = { ...USO, fotosBytes: R2_FREE_PLAN_STORAGE_BYTES / 2, respaldosBytes: R2_FREE_PLAN_STORAGE_BYTES / 4 }
  const { activaciones_restantes: restantes, limite } = estimarCapacidad(casiLleno)
  assert.deepEqual({ restantes, limite }, { restantes: 25, limite: 'storage' })
})

test('sin medicion de fotos solo cuenta la base, y un limite superado deja cero', () => {
  assert.equal(estimarCapacidad({ ...USO, fotosBytes: null }).limite, 'database')
  assert.equal(estimarCapacidad({ ...USO, baseDatosBytes: 4000 }).activaciones_restantes, 0)
  assert.deepEqual(estimarCapacidad({ ...USO, activaciones: 0, activacionesConFoto: 0 }),
    { activaciones_restantes: null, limite: null, bytes_por_foto: null })
})

test('el limite de la base usa el plan gratuito si la variable no es valida', () => {
  assert.equal(resolverLimiteBaseDatos('100'), 100 * 1024 * 1024)
  for (const valor of [undefined, '', '0', 'x']) assert.equal(resolverLimiteBaseDatos(valor), 500 * 1024 * 1024)
})
