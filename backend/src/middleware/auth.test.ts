import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import express from 'express'
import test from 'node:test'
import {
  hashSessionToken,
  requireAdmin,
  sessionCookieOptions,
  type UserRole,
} from './auth.js'

test('session tokens are stored as one-way SHA-256 hashes', () => {
  const token = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
  const tokenHash = hashSessionToken(token)

  assert.match(tokenHash, /^[a-f0-9]{64}$/)
  assert.notEqual(tokenHash, token)
  assert.equal(hashSessionToken(token), tokenHash)
  assert.notEqual(hashSessionToken(`${token}x`), tokenHash)
})

test('session cookies are cross-site compatible and secure in production', () => {
  assert.deepEqual(sessionCookieOptions(false), {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    path: '/',
  })
  assert.deepEqual(sessionCookieOptions(true), {
    httpOnly: true,
    sameSite: 'none',
    secure: true,
    path: '/',
  })
})

test('HTTPS frontend configuration enables secure cookies even without production NODE_ENV', () => {
  const previousNodeEnv = process.env.NODE_ENV
  const previousFrontendOrigin = process.env.FRONTEND_ORIGIN
  process.env.NODE_ENV = 'development'
  process.env.FRONTEND_ORIGIN = 'https://musibanda.up.railway.app'

  try {
    assert.deepEqual(sessionCookieOptions(), {
      httpOnly: true,
      sameSite: 'none',
      secure: true,
      path: '/',
    })
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = previousNodeEnv
    if (previousFrontendOrigin === undefined) delete process.env.FRONTEND_ORIGIN
    else process.env.FRONTEND_ORIGIN = previousFrontendOrigin
  }
})

test('administrator guard rejects customer and musician roles', async (context) => {
  const app = express()
  app.get('/admin', (req, _res, next) => {
    const role = req.get('x-test-role')
    if (role === 'admin' || role === 'customer' || role === 'musician') {
      req.user = {
        id: 'test-user',
        firstName: 'Test',
        middleName: null,
        lastName: 'User',
        email: 'test@example.com',
        contactNumber: '12345678',
        role: role as UserRole,
        accountStatus: 'active',
        profileImageUrl: null,
      }
    }
    next()
  }, requireAdmin, (_req, res) => res.status(204).end())

  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  context.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))

  const address = server.address() as AddressInfo
  for (const role of ['customer', 'musician']) {
    const response = await fetch(`http://127.0.0.1:${address.port}/admin`, { headers: { 'x-test-role': role } })
    assert.equal(response.status, 403)
  }
  const adminResponse = await fetch(`http://127.0.0.1:${address.port}/admin`, { headers: { 'x-test-role': 'admin' } })
  assert.equal(adminResponse.status, 204)
})
