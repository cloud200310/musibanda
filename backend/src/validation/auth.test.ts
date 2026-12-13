import assert from 'node:assert/strict'
import test from 'node:test'
import {
  administratorPasswordSchema,
  changePasswordSchema,
  generatedMusicianStageNameSchema,
  loginSchema,
  passwordSchema,
  profileSchema,
  registerSchema,
} from './auth.js'

const validRegistration = {
  firstName: 'Avery',
  middleName: 'Mae',
  lastName: 'Music',
  email: 'avery@example.com',
  password: 'music123',
  contactNumber: '+639171234567',
  role: 'customer',
}

test('registration accepts customer and musician roles only', () => {
  assert.equal(registerSchema.safeParse(validRegistration).success, true)
  assert.equal(registerSchema.safeParse({ ...validRegistration, middleName: '' }).success, true)
  assert.equal(registerSchema.safeParse({ ...validRegistration, middleName: undefined }).success, true)
  assert.equal(registerSchema.safeParse({ ...validRegistration, firstName: '' }).success, false)
  assert.equal(registerSchema.safeParse({ ...validRegistration, lastName: '' }).success, false)
  assert.equal(
    registerSchema.safeParse({ ...validRegistration, role: 'musician' }).success,
    true,
  )
  assert.equal(
    registerSchema.safeParse({ ...validRegistration, role: 'admin' }).success,
    false,
  )
})

test('generated musician stage names must fit the database column', () => {
  assert.equal(generatedMusicianStageNameSchema.safeParse('🎵'.repeat(150)).success, true)
  const tooLong = generatedMusicianStageNameSchema.safeParse('🎵'.repeat(151))
  assert.equal(tooLong.success, false)
  if (!tooLong.success) {
    assert.match(tooLong.error.issues[0]?.message ?? '', /150-character limit/)
  }
})

test('account profile updates accept separate names and an optional middle name', () => {
  const profile = {
    firstName: 'Avery',
    middleName: '',
    lastName: 'Music',
    contactNumber: null,
  }
  assert.equal(profileSchema.safeParse(profile).success, true)
  assert.equal(profileSchema.safeParse({ ...profile, middleName: 'M'.repeat(101) }).success, false)
  assert.equal(profileSchema.safeParse({ ...profile, firstName: '' }).success, false)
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
