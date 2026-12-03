import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import test from 'node:test'
import app from '../app.js'
import { userListQuerySchema } from './admin.js'

test('admin user list validates role, status, and bounded pagination filters', () => {
  const parsed = userListQuerySchema.safeParse({
    search: '  band  ',
    role: 'musician',
    status: 'inactive',
    page: '2',
    pageSize: '25',
  })
  assert.equal(parsed.success, true)
  if (parsed.success) {
    assert.deepEqual(parsed.data, {
      search: 'band',
      role: 'musician',
      status: 'inactive',
      page: 2,
      pageSize: 25,
    })
  }

  assert.equal(userListQuerySchema.safeParse({ role: 'visitor' }).success, false)
  assert.equal(userListQuerySchema.safeParse({ status: 'disabled' }).success, false)
  assert.equal(userListQuerySchema.safeParse({ page: '0' }).success, false)
  assert.equal(userListQuerySchema.safeParse({ pageSize: '100' }).success, false)
})

test('admin user list and detail endpoints reject unauthenticated requests', async (context) => {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  context.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))

  const address = server.address() as AddressInfo
  for (const path of [
    '/api/admin/users',
    '/api/admin/users/00000000-0000-4000-8000-000000000000',
    '/api/admin/payments/00000000-0000-4000-8000-000000000000',
  ]) {
    const response = await fetch(`http://127.0.0.1:${address.port}${path}`)
    assert.equal(response.status, 401)
    assert.deepEqual(await response.json(), { message: 'Please sign in to continue.' })
  }
})
