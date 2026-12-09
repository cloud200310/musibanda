import assert from 'node:assert/strict'
import test from 'node:test'
import {
  administratorPasswordSchema,
  changePasswordSchema,
  loginSchema,
  passwordSchema,
  registerSchema,
} from './auth.js'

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

test('registration accepts 8 to 64 characters without character-type requirements', () => {
  for (const password of ['music123', 'band2026', 'artist88', 'password', '12345678', 'symbols!']) {
    assert.equal(registerSchema.safeParse({ ...validRegistration, password }).success, true)
  }
  assert.equal(passwordSchema.safeParse('x'.repeat(64)).success, true)
  assert.equal(registerSchema.safeParse({ ...validRegistration, email: 'not-an-email' }).success, false)
  assert.equal(passwordSchema.safeParse('short7').success, false)
  assert.equal(passwordSchema.safeParse('x'.repeat(65)).success, false)
})

test('password changes use the same 8 to 64 character rule as registration', () => {
  assert.equal(changePasswordSchema.safeParse({
    currentPassword: 'existing',
    newPassword: 'a simple passphrase with spaces and !',
  }).success, true)
  assert.equal(changePasswordSchema.safeParse({
    currentPassword: 'existing',
    newPassword: 'seven77',
  }).success, false)
  assert.equal(changePasswordSchema.safeParse({
    currentPassword: 'existing',
    newPassword: 'x'.repeat(65),
  }).success, false)
})

test('administrator passwords use the same 8 to 64 character rule as users', () => {
  assert.equal(administratorPasswordSchema.safeParse('AdminPassword123').success, true)
  assert.equal(administratorPasswordSchema.safeParse('12345678').success, true)
  assert.equal(administratorPasswordSchema.safeParse('short7').success, false)
  assert.equal(administratorPasswordSchema.safeParse('x'.repeat(65)).success, false)
})

test('login validates an email and requires a password', () => {
  assert.equal(loginSchema.safeParse({ email: 'avery@example.com', password: 'x' }).success, true)
  assert.equal(loginSchema.safeParse({ email: 'invalid', password: 'x' }).success, false)
  assert.equal(loginSchema.safeParse({ email: 'avery@example.com', password: '' }).success, false)
})
