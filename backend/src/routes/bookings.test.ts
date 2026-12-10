import assert from 'node:assert/strict'
import test from 'node:test'
import { bookingRequestSchema, getBookingStatusTransition } from './bookings.js'

const validBookingRequest = {
  musicianId: '4db52e8a-77c5-4809-8c22-117289d67e4e',
  eventName: 'Ana and Mark wedding',
  eventType: 'Wedding',
  eventDate: '2027-01-15',
  eventStartTime: '18:30',
  durationMinutes: 180,
  guestCount: 120,
  eventDescription: 'An evening reception with acoustic music.',
  venueName: 'Garden Hall',
  venueAddress: '123 Main Street, Barangay Central',
  city: 'Davao City',
  province: 'Davao del Sur',
  postalCode: '8000',
  mapUrl: 'https://maps.google.com/?q=garden+hall',
  venueType: 'outdoor',
  venueInstructions: 'Use the side entrance for load-in.',
}

const compactBookingRequest = {
  musicianId: validBookingRequest.musicianId,
  eventDetails: 'Wedding reception\nPlease play our preferred songs.',
  eventLocation: 'Garden Hall, 123 Main Street, Davao City/Davao del Sur',
  eventDate: '2027-01-15',
  eventStartTime: '18:30',
  durationMinutes: 180,
}

test('booking request validates required event and venue information', () => {
  assert.equal(bookingRequestSchema.safeParse(validBookingRequest).success, true)
  assert.equal(bookingRequestSchema.safeParse({
    ...validBookingRequest,
    venueAddress: '',
  }).success, false)
  assert.equal(bookingRequestSchema.safeParse({
    ...validBookingRequest,
    durationMinutes: 20,
  }).success, false)
  assert.equal(bookingRequestSchema.safeParse({
    ...validBookingRequest,
    mapUrl: 'not-a-url',
  }).success, false)
  assert.equal(bookingRequestSchema.safeParse({
    ...validBookingRequest,
    mapUrl: 'javascript:alert(1)',
  }).success, false)
})

test('compact booking requests derive legacy database fields with safe defaults', () => {
  const parsed = bookingRequestSchema.safeParse(compactBookingRequest)
  assert.equal(parsed.success, true)
  if (!parsed.success) return

  assert.equal(parsed.data.eventName, 'Wedding reception')
  assert.equal(parsed.data.eventType, 'Other')
  assert.equal(parsed.data.eventLocation, compactBookingRequest.eventLocation)
  assert.equal(parsed.data.venueName, compactBookingRequest.eventLocation)
  assert.equal(parsed.data.venueAddress, compactBookingRequest.eventLocation)
  assert.equal(parsed.data.city, '')
  assert.equal(parsed.data.province, '')
  assert.equal(parsed.data.guestCount, 1)
  assert.equal(parsed.data.venueType, 'indoor')
  assert.equal(parsed.data.eventDescription, compactBookingRequest.eventDetails)
})

test('compact booking requests require a location but allow empty event notes', () => {
  assert.equal(bookingRequestSchema.safeParse({
    ...compactBookingRequest,
    eventLocation: '',
  }).success, false)
  const parsed = bookingRequestSchema.safeParse({
    ...compactBookingRequest,
    eventDetails: '',
  })
  assert.equal(parsed.success, true)
  if (parsed.success) {
    assert.equal(parsed.data.eventDescription, '')
    assert.equal(parsed.data.eventName, 'Other booking')
  }
})

test('legacy booking requests with separate location fields remain compatible', () => {
  const parsed = bookingRequestSchema.safeParse(validBookingRequest)
  assert.equal(parsed.success, true)
  if (!parsed.success) return

  assert.equal(parsed.data.eventLocation, '123 Main Street, Barangay Central, Davao City, Davao del Sur')
  assert.equal(parsed.data.eventName, validBookingRequest.eventName)
  assert.equal(parsed.data.venueName, validBookingRequest.venueName)
})

test('booking actions confirm accepted requests and only complete confirmed performances', () => {
  assert.equal(getBookingStatusTransition('pending', 'accept'), 'confirmed')
  assert.equal(getBookingStatusTransition('pending', 'reject'), 'rejected')
  assert.equal(getBookingStatusTransition('confirmed', 'complete'), 'completed')
  assert.equal(getBookingStatusTransition('pending', 'complete'), null)
  assert.equal(getBookingStatusTransition('confirmed', 'accept'), null)
})
