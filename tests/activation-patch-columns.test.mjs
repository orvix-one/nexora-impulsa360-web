import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ACTIVATION_EDITABLE_FIELDS } from '../server/activaciones/rules.js'
import { columnaNombreComercial, construirCambios, crearFormulario, validarEdicion, validarFoto } from '../src/lib/activaciones/edicion.js'

const serverSource = readFileSync(new URL('../server/activaciones/routes.js', import.meta.url), 'utf8')

const TIENDA = {
  id: 'a1',
  categoria: 'tienda_barrio',
  tipo_activacion: 'comercio',
  tamano_tienda: 'Mediana',
  tipo_tienda: 'mediana',
  nombre_comercio: 'Tienda Ana',
  nombres_cliente: null,
  apellidos_cliente: null,
  ci_cliente: null,
  ciudad_activacion: 'la_paz',
  observaciones: null,
}

function cambiosDe(fila, edicion) {
  const inicial = crearFormulario(fila)
  return construirCambios({ ...inicial, ...edicion }, inicial, fila)
}

test('PATCH permite observaciones, creditos, remesas e identidad, pero no tipo_grupo', () => {
  for (const campo of ['observaciones', 'creditos', 'remesas', 'nombres_cliente', 'apellidos_cliente', 'ci_cliente']) {
    assert.ok(ACTIVATION_EDITABLE_FIELDS.has(campo), campo)
  }
  assert.ok(!ACTIVATION_EDITABLE_FIELDS.has('tipo_grupo'))
})

test('sin ediciones no se envía nada, aunque la fila tenga clasificación ajena a su categoría', () => {
  assert.deepEqual(cambiosDe(TIENDA, {}), {})
  assert.deepEqual(cambiosDe({ ...TIENDA, categoria: 'transeunte', tipo_activacion: 'transeunte', rubro_comercio: 'Otro' }, {}), {})
})

test('el PATCH solo lleva los campos modificados, y todos son editables', () => {
  const cambios = cambiosDe(TIENDA, { apellidos_cliente: 'Rojas', ci_cliente: '123', observaciones: 'ok', remesas: true })
  assert.deepEqual(cambios, { apellidos_cliente: 'Rojas', ci_cliente: '123', observaciones: 'ok', remesas: true })
  for (const campo of Object.keys(cambios)) assert.ok(ACTIVATION_EDITABLE_FIELDS.has(campo), campo)
})

test('identidad y nombre comercial usan columnas independientes', () => {
  assert.equal(columnaNombreComercial({ comercio: null, cliente: 'Ana' }), 'cliente')
  assert.equal(columnaNombreComercial({ comercio: null }), 'comercio')
  assert.equal(columnaNombreComercial({ nombres_cliente: 'Ana' }), null)
  assert.deepEqual(cambiosDe(TIENDA, { nombre_comercial: 'Tienda Eva', nombres_cliente: 'Eva' }),
    { nombre_comercio: 'Tienda Eva', nombres_cliente: 'Eva' })
})

test('tipo_tienda solo se sincroniza y envía si cambió el tamaño', () => {
  const conTamano = cambiosDe(TIENDA, { tamano_tienda: 'Grande' })
  assert.deepEqual([conTamano.tamano_tienda, conTamano.tipo_tienda], ['Grande', 'Grande'])
  const soloSubtipo = cambiosDe(TIENDA, { tipo_activacion: 'limbo' })
  assert.equal(soloSubtipo.tipo_activacion, 'limbo')
  assert.ok(!('tamano_tienda' in soloSubtipo) && !('tipo_tienda' in soloSubtipo))
})

test('la edición exige motivo y valida contacto, error y foto', () => {
  const validar = (edicion, motivo = 'corrección') => validarEdicion({ ...crearFormulario(TIENDA), ...edicion }, motivo, TIENDA)
  assert.equal(validar({}), null)
  assert.match(validar({}, ' '), /motivo/)
  assert.match(validar({ email_cliente: 'ana@' }), /correo/)
  assert.match(validar({ telefono_cliente: 'abc' }), /telefono/)
  assert.match(validar({ hubo_error: true }), /tipo de error/)
  assert.match(validar({ hubo_error: true, tipo_error: 'Otro' }), /Describe/)
  assert.equal(validarFoto({ type: 'image/png', size: 10 }), null)
  assert.match(validarFoto({ type: 'application/pdf', size: 10 }), /JPEG/)
  assert.match(validarFoto({ type: 'image/png', size: 11 * 1024 * 1024 }), /10 MB/)
})

test('el servidor valida la categoría como metadato y usa la clasificación corregida', () => {
  assert.match(serverSource, /const activationCategory = normalizeText\(req\.body\?\.categoriaActivacion\)/)
  assert.match(serverSource, /import \{[\s\S]*?validateActivationClassification,?[\s\S]*?\} from '(\.\.\/)+shared\/activationEditing\.js'/)
  assert.match(serverSource, /Object\.assign\(updatePayload, activationClassificationUpdate\(normalizedClassification\)\)/)
})
