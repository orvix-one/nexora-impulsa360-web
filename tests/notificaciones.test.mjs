import test from 'node:test'
import assert from 'node:assert/strict'
import { IDS, seedTables, startPortal, TOKENS } from './helpers/portalApp.mjs'

async function enviarARol(rolObjetivo) {
  const tables = seedTables()
  tables.activador_roles.push({ usuario_id: IDS.activador, rol: 'lider' })
  const portal = await startPortal(tables)
  try {
    const response = await portal.post('/admin/notifications', TOKENS.admin, {
      titulo: 'Aviso',
      mensaje: 'Mensaje de prueba',
      tipoAudiencia: 'role',
      rolObjetivo,
    })
    assert.equal(response.status, 201)
    const { notification } = await response.json()
    const destinatarios = portal.supabase.tables.notificaciones_destinatarios.map((row) => row.usuario_id).sort()
    assert.equal(notification.destinatarios_total, destinatarios.length)
    return destinatarios
  } finally {
    await portal.close()
  }
}

test('a role notification reaches active users who hold the role as secondary', async () => {
  assert.deepEqual(await enviarARol('lider'), [IDS.lider, IDS.liderAjeno, IDS.activador].sort())
})

test('a user with several roles still gets notifications for the primary one', async () => {
  assert.deepEqual(await enviarARol('activador'), [IDS.activador, IDS.ajeno].sort())
})
