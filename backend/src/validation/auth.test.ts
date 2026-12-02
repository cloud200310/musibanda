import assert from 'node:assert/strict'
import test from 'node:test'
import { changePasswordSchema, loginSchema, passwordSchema, registerSchema } from './auth.js'

const validRegistration = {
  fullName: 'Avery Music',
  email: 'avery@example.com',
  password: 'music123',
  phone: '+639171234567',
  role: 'customer',
}

test('registration accepts customer and musician roles only', () => {
  assert.equal(registerSchema.safeParse(validRegistration).success, true)
  assert.equal(
    registerSchema.safeParse({ ...validRegistration, role: 'musician' }).success,
    true,
  )
  assert.equal(
    registerSchema.safeParse({ ...validRegistration, role: 'admin' }).success,
    false,
  )
})

test('registration accepts the requested 8-character examples and rejects other lengths', () => {
  for (const password of ['music123', 'band2026', 'artist88']) {
    assert.equal(registerSchema.safeParse({ ...validRegistration, password }).success, true)
  }
  assert.equal(passwordSchema.safeParse('Ab!234xy').success, true)
  assert.equal(registerSchema.safeParse({ ...validRegistration, email: 'not-an-email' }).success, false)
  assert.equal(passwordSchema.safeParse('short7').success, false)
  assert.equal(passwordSchema.safeParse('longpassword').success, false)
})

test('password changes use the same exact-length rule as registration', () => {
  assert.equal(changePasswordSchema.safeParse({
    currentPassword: 'existing',
    newPassword: 'music123',
  }).success, true)
  assert.equal(changePasswordSchema.safeParse({
    currentPassword: 'existing',
    newPassword: 'seven77',
  }).success, false)
})

test('login validates an email and requires a password', () => {
  assert.equal(loginSchema.safeParse({ email: 'avery@example.com', password: 'x' }).success, true)
  assert.equal(loginSchema.safeParse({ email: 'invalid', password: 'x' }).success, false)
  assert.equal(loginSchema.safeParse({ email: 'avery@example.com', password: '' }).success, false)
})
