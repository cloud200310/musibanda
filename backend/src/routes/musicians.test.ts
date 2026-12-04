import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import app from '../app.js'
import { profileSchema, searchSchema } from './musicians.js'

test('musician search validates hierarchical locations, multiple genres, and price ranges', () => {
  const validFilters = searchSchema.safeParse({
    regionCode: '010000000',
    provinceCode: '012800000',
    cityMunicipalityCode: '012801000',
    genres: 'Jazz,Rock',
    minPrice: '500',
    maxPrice: '5000',
  })
  assert.equal(validFilters.success, true)

  const invalidLocation = searchSchema.safeParse({
    regionCode: '010000000',
    provinceCode: '022000000',
    cityMunicipalityCode: '020901000',
  })
  assert.equal(invalidLocation.success, false)
  assert.equal(searchSchema.safeParse({
    regionCode: '130000000',
    cityMunicipalityCode: '137606000',
  }).success, true)

  const invalidPriceRange = searchSchema.safeParse({ minPrice: '5000', maxPrice: '500' })
  assert.equal(invalidPriceRange.success, false)
})

test('musician profile validation accepts official codes and rejects mismatched location hierarchy', () => {
  const profile = {
    stageName: 'Test band',
    bio: 'A test profile',
    genres: ['Jazz'],
    city: 'Adams',
    regionCode: '010000000',
    provinceCode: '012800000',
    cityMunicipalityCode: '012801000',
    startingPrice: null,
    eventTypes: [],
  }
  assert.equal(profileSchema.safeParse(profile).success, true)
  assert.equal(profileSchema.safeParse({ ...profile, cityMunicipalityCode: '020901000' }).success, false)
  assert.equal(profileSchema.safeParse({
    ...profile,
    city: 'Pateros',
    regionCode: '130000000',
    provinceCode: null,
    cityMunicipalityCode: '137606000',
  }).success, true)
})

test('musician profile price accepts numeric values and rejects strings or negative amounts', () => {
  const profile = {
    stageName: 'Test band',
    bio: 'A test profile',
    genres: ['Jazz'],
    city: 'Adams',
    regionCode: '010000000',
    provinceCode: '012800000',
    cityMunicipalityCode: '012801000',
    eventTypes: [],
  }
  assert.equal(profileSchema.safeParse({ ...profile, startingPrice: 1250.5 }).success, true)
  assert.equal(profileSchema.safeParse({ ...profile, startingPrice: '1250.50' }).success, false)
  assert.equal(profileSchema.safeParse({ ...profile, startingPrice: -1 }).success, false)
})

test('musician profiles accept and normalize YouTube video links only', () => {
  const profile = {
    stageName: 'Test band',
    bio: 'A test profile',
    genres: ['Jazz'],
    city: 'Adams',
    eventTypes: [],
    startingPrice: null,
  }
  const shortLink = profileSchema.safeParse({
    ...profile,
    youtubeVideoUrl: 'https://youtu.be/AbCdEf12345?t=45',
  })
  assert.equal(shortLink.success, true)
  if (shortLink.success) {
    assert.equal(shortLink.data.youtubeVideoUrl, 'https://www.youtube.com/watch?v=AbCdEf12345')
  }
  assert.equal(profileSchema.safeParse({
    ...profile,
    youtubeVideoUrl: 'https://youtube.com.evil.example/watch?v=AbCdEf12345',
  }).success, false)
  assert.equal(profileSchema.safeParse({
    ...profile,
    youtubeVideoUrl: 'https://youtube.com/watch?v=not-a-valid-id',
  }).success, false)
})

test('private APIs reject unauthenticated requests', async (context) => {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  context.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))

  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const origin = `http://127.0.0.1:${address.port}`

  for (const path of [
    '/api/musicians',
    '/api/musicians/me/profile',
    '/api/bookings/mine',
    '/api/notifications/mine',
  ]) {
    const response = await fetch(`${origin}${path}`)
    assert.equal(response.status, 401)
    assert.deepEqual(await response.json(), { message: 'Please sign in to continue.' })
  }

  for (const [path, method] of [
    ['/api/bookings', 'POST'],
    ['/api/bookings/00000000-0000-4000-8000-000000000000/status', 'PATCH'],
    ['/api/bookings/00000000-0000-4000-8000-000000000000/cancel', 'PATCH'],
    ['/api/bookings/00000000-0000-4000-8000-000000000000/payments', 'POST'],
  ]) {
    const response = await fetch(`${origin}${path}`, { method })
    assert.equal(response.status, 401)
    assert.deepEqual(await response.json(), { message: 'Please sign in to continue.' })
  }

  const uploadResponse = await fetch(`${origin}/api/profile-image`, {
    method: 'POST',
    body: new FormData(),
  })
  assert.equal(uploadResponse.status, 401)
  assert.deepEqual(await uploadResponse.json(), { message: 'Please sign in to continue.' })

  const passwordResponse = await fetch(`${origin}/api/auth/change-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword: 'existing', newPassword: 'music123' }),
  })
  assert.equal(passwordResponse.status, 401)
  assert.deepEqual(await passwordResponse.json(), { message: 'Please sign in to continue.' })
})
