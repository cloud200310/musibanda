import assert from 'node:assert/strict'
import test from 'node:test'
import { bookingRequestSchema, paymentSubmissionSchema } from './bookings.js'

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

test('payment reference accepts supported manual methods and rejects client-supplied amounts', () => {
  assert.equal(paymentSubmissionSchema.safeParse({
    paymentType: 'deposit',
    paymentMethod: 'gcash',
    reference: 'GCASH-12345',
  }).success, true)
  assert.equal(paymentSubmissionSchema.safeParse({
    paymentType: 'balance',
    paymentMethod: 'cash',
    reference: 'CASH-12345',
  }).success, false)
  assert.equal(paymentSubmissionSchema.safeParse({
    paymentType: 'deposit',
    paymentMethod: 'maya',
    reference: 'A1',
    amount: 1,
  }).success, false)
})
