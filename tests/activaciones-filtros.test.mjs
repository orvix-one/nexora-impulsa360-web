import assert from 'node:assert/strict'
import test from 'node:test'
import {
  aplicarFiltrosActivaciones,
  escaparLike,
  normalizarFiltros,
  resolverMunicipiosDePlaza,
} from '../server/activaciones/filtros.js'
import { conPlaza, conPlazaSinMunicipio, parsearPagina } from '../server/activaciones/listado.js'
import { municipioPorEtiqueta, opcionesMunicipio } from '../src/lib/filtrosTerritorio.js'
import { createFakeSupabase } from './helpers/fakeSupabase.mjs'

const LA_PAZ = 'c0000000-0000-4000-8000-000000000001'
const EL_ALTO = 'c0000000-0000-4000-8000-000000000002'
const vacios = { plaza: '', municipio: null, impulsador: '', fechaDesde: '', fechaHasta: '' }

test('normalizarFiltros: recorta, deja solo fecha, ordena un rango invertido e ignora ids invalidos', () => {
  assert.deepEqual(normalizarFiltros({ plaza: ` ${LA_PAZ} `, municipio: '12', fechaDesde: '2026-10-09T10:00:00Z', fechaHasta: '2026-10-01' }), {
    ...vacios,
    plaza: LA_PAZ,
    municipio: 12,
    fechaDesde: '2026-10-01',
    fechaHasta: '2026-10-09',
  })
  assert.deepEqual(normalizarFiltros({ plaza: 'La Paz', municipio: '1;drop', fechaDesde: 'no-es-fecha', impulsador: 5 }), vacios)
})

test('escaparLike neutraliza comodines de LIKE', () => {
  assert.equal(escaparLike('50%_off\\'), '50\\%\\_off\\\\')
})

test('parsearPagina acota page y pageSize', () => {
  assert.deepEqual(parsearPagina({}), { page: 1, pageSize: 50 })
  assert.deepEqual(parsearPagina({ page: '3', pageSize: '20' }), { page: 3, pageSize: 20 })
  assert.deepEqual(parsearPagina({ page: '-4', pageSize: '9999' }), { page: 1, pageSize: 100 })
  assert.deepEqual(parsearPagina({ page: 'x', pageSize: '0' }), { page: 1, pageSize: 50 })
})

const filas = [
  { id: 1, municipio_id: 10, plaza_base_id_registro: LA_PAZ, zona_activacion: 'Centro', impulsador: 'Ana Pérez', fecha_activacion: '2026-10-05' },
  { id: 2, municipio_id: 11, plaza_base_id_registro: LA_PAZ, zona_activacion: 'Sopocachi', impulsador: 'ana pérez', fecha_activacion: '2026-10-04' },
  { id: 3, municipio_id: 20, plaza_base_id_registro: LA_PAZ, zona_activacion: 'Senkata', impulsador: 'Beto', fecha_activacion: '2026-10-03' },
  { id: 4, municipio_id: null, plaza_base_id_registro: LA_PAZ, zona_activacion: '100%_zona', impulsador: 'Carla', fecha_activacion: '2026-10-02' },
  { id: 5, municipio_id: null, plaza_base_id_registro: EL_ALTO, zona_activacion: null, impulsador: 'Diego', fecha_activacion: '2026-10-01' },
]
const plaza_municipios = [
  { plaza_id: LA_PAZ, municipio_id: 10 },
  { plaza_id: LA_PAZ, municipio_id: 11 },
  { plaza_id: EL_ALTO, municipio_id: 20 },
]

async function filtrar(entrada) {
  const supabase = createFakeSupabase({ tables: { activaciones: filas, plaza_municipios } })
  const filtros = await resolverMunicipiosDePlaza(supabase, normalizarFiltros(entrada))
  return (await aplicarFiltrosActivaciones(supabase.from('activaciones').select('*'), filtros)).data.map((row) => row.id)
}

test('la plaza sigue al municipio y solo sin municipio usa la plaza guardada', async () => {
  assert.deepEqual(await filtrar({ plaza: LA_PAZ }), [1, 2, 4], 'la 3 guarda La Paz pero ocurrio en un municipio de El Alto')
  assert.deepEqual(await filtrar({ plaza: EL_ALTO }), [3, 5])
})

test('municipio, impulsador y fechas se combinan', async () => {
  assert.deepEqual(await filtrar({}), [1, 2, 3, 4, 5])
  assert.deepEqual(await filtrar({ municipio: '11' }), [2])
  assert.deepEqual(await filtrar({ impulsador: '%' }), [])
  assert.deepEqual(await filtrar({ impulsador: 'ANA', fechaDesde: '2026-10-05', fechaHasta: '2026-10-04' }), [1, 2])
  assert.deepEqual(await filtrar({ plaza: LA_PAZ, municipio: '20' }), [])
})

test('la plaza de la fila sale del municipio y cae a la guardada sin municipio', () => {
  const municipio = { plaza_municipios: { plaza: { nombre: 'Cochabamba' } } }
  assert.equal(conPlaza({ municipio, plaza_base_registro: 'Santa Cruz' }).plaza_activacion, 'Cochabamba')
  assert.equal(conPlaza({ municipio: null, plaza_base_registro: 'Santa Cruz' }).plaza_activacion, 'Santa Cruz')
  assert.equal(conPlaza({}).plaza_activacion, '')
  assert.deepEqual(conPlazaSinMunicipio({ id: 1, municipio }), { id: 1, plaza_activacion: 'Cochabamba' })
})

const municipios = [
  { id: 1, nombre: 'Sacaba', departamento: 'Cochabamba', plaza_id: 'cbba' },
  { id: 2, nombre: 'Quillacollo', departamento: 'Cochabamba', plaza_id: 'cbba' },
  { id: 3, nombre: 'San Ramón', departamento: 'Santa Cruz', plaza_id: 'scz' },
  { id: 4, nombre: 'San Ramon', departamento: 'Beni', plaza_id: 'tdd' },
]

test('opcionesMunicipio acota a la plaza y desambigua nombres repetidos con el departamento', () => {
  assert.deepEqual(opcionesMunicipio(municipios, 'cbba'), [{ id: 2, etiqueta: 'Quillacollo' }, { id: 1, etiqueta: 'Sacaba' }])
  assert.deepEqual(opcionesMunicipio(municipios, 'scz'), [{ id: 3, etiqueta: 'San Ramón' }])
  assert.deepEqual(opcionesMunicipio(municipios, '').map((o) => o.etiqueta).slice(2), ['San Ramon (Beni)', 'San Ramón (Santa Cruz)'])
})

test('municipioPorEtiqueta reconoce la etiqueta sin tildes ni mayusculas y nada mas', () => {
  const opciones = opcionesMunicipio(municipios, '')
  assert.equal(municipioPorEtiqueta(opciones, ' sacaba '), 1)
  assert.equal(municipioPorEtiqueta(opciones, 'san ramon (santa cruz)'), 3)
  assert.equal(municipioPorEtiqueta(opciones, 'Saca'), null)
  assert.equal(municipioPorEtiqueta(opciones, ''), null)
})
