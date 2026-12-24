import test from 'node:test'
import assert from 'node:assert/strict'
import { createReauthentication } from '../server/platform/auth/reauthentication.js'

const USER = { email: ' Admin@Test.bo ', auth_user_id: 'auth-1' }

async function run({ body, user = USER, result = { data: { user: { id: 'auth-1' } }, error: null } }) {
  const attempts = []
  const req = { body, user }
  let rejection = null
  let passed = false
  const middleware = createReauthentication({
    createVerificationClient: () => ({
      auth: { signInWithPassword: async (credentials) => { attempts.push(credentials); return result } },
    }),
    jsonError: (_res, status, message) => { rejection = { status, message } },
  })
  await middleware(req, {}, () => { passed = true })
  return { attempts, req, rejection, passed }
}

test('the right password passes and never reaches the handler', async () => {
  const { attempts, req, rejection, passed } = await run({ body: { password: 'secreta', nombre: 'x' } })
  assert.equal(passed, true)
  assert.equal(rejection, null)
  assert.deepEqual(attempts, [{ email: 'admin@test.bo', password: 'secreta' }])
  assert.deepEqual(req.body, { nombre: 'x' })
})

test('a missing password is rejected without trying to sign in', async () => {
  for (const body of [undefined, {}, { password: 123 }]) {
    const { attempts, rejection, passed } = await run({ body })
    assert.equal(rejection.status, 400)
    assert.equal(passed, false)
    assert.equal(attempts.length, 0)
  }
})

test('a wrong password, another account or a user without email is rejected', async () => {
  const body = { password: 'secreta' }
  const cases = [
    { body: { ...body }, result: { data: { user: null }, error: new Error('invalid') } },
    { body: { ...body }, result: { data: { user: { id: 'auth-2' } }, error: null } },
    { body: { ...body }, user: { ...USER, email: null } },
  ]
  for (const options of cases) {
    const { rejection, passed } = await run(options)
    assert.equal(rejection.status, 401)
    assert.equal(passed, false)
  }
})
