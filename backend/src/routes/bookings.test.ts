import assert from 'node:assert/strict'
import test from 'node:test'
import { getBookingStatusTransition } from './bookings.js'
import { bookingRequestSchema } from './bookings.js'

const validBookingRequest = {
  musicianId: '4db52e8a-77c5-4809-8c22-117289d67e4e',
  eventDate: '2027-01-15',
  startTime: '18:30',
  duration: 2.5,
  street: '123 Main Street',
  barangay: 'Central',
  cityMunicipality: 'Davao City',
  province: 'Davao del Sur',
  postalCode: '8000',
  eventType: 'Wedding',
  eventDetails: 'An evening reception with acoustic music.',
}

test('booking requests require separate address fields and valid schedule details', () => {
  assert.equal(bookingRequestSchema.safeParse(validBookingRequest).success, true)
  assert.equal(bookingRequestSchema.safeParse({ ...validBookingRequest, street: '' }).success, false)
  assert.equal(bookingRequestSchema.safeParse({ ...validBookingRequest, barangay: '' }).success, false)
  assert.equal(bookingRequestSchema.safeParse({ ...validBookingRequest, cityMunicipality: '' }).success, false)
  assert.equal(bookingRequestSchema.safeParse({ ...validBookingRequest, province: '' }).success, false)
  assert.equal(bookingRequestSchema.safeParse({ ...validBookingRequest, duration: 0 }).success, false)
  assert.equal(bookingRequestSchema.safeParse({ ...validBookingRequest, duration: 0.333 }).success, false)
  assert.equal(bookingRequestSchema.safeParse({ ...validBookingRequest, startTime: '25:00' }).success, false)
})

test('booking requests allow optional event details and postal code', () => {
  const parsed = bookingRequestSchema.safeParse({
    ...validBookingRequest,
    eventType: undefined,
    eventDetails: undefined,
    postalCode: undefined,
  })
  assert.equal(parsed.success, true)
  if (parsed.success) {
    assert.equal(parsed.data.eventType, null)
    assert.equal(parsed.data.eventDetails, null)
    assert.equal(parsed.data.postalCode, null)
  }
})

test('booking actions confirm accepted requests and only complete confirmed performances', () => {
  assert.equal(getBookingStatusTransition('pending', 'accept'), 'confirmed')
  assert.equal(getBookingStatusTransition('pending', 'reject'), 'rejected')
  assert.equal(getBookingStatusTransition('confirmed', 'complete'), 'completed')
  assert.equal(getBookingStatusTransition('pending', 'complete'), null)
  assert.equal(getBookingStatusTransition('confirmed', 'accept'), null)
})
