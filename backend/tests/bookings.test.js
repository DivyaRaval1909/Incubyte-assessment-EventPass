import request from 'supertest';
import { describe, it, expect, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import Event from '../src/models/Event.js';
import Booking from '../src/models/Booking.js';
import { signToken } from '../src/services/auth.service.js';
import { acquireLock, releaseLock } from '../src/services/lock.service.js';

describe('Bookings, Cancellation & Distributed Lock API', () => {
  const app = createApp();
  let userAToken;
  let userBToken;
  let adminToken;
  let userA;

  const futureDate = (daysAhead = 5) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
  const pastDate = (daysAgo = 2) =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    userA = await User.create({
      name: 'User A',
      email: 'usera@example.com',
      passwordHash: 'Password123!',
      role: 'user',
    });
    const userB = await User.create({
      name: 'User B',
      email: 'userb@example.com',
      passwordHash: 'Password123!',
      role: 'user',
    });
    const admin = await User.create({
      name: 'Admin',
      email: 'admin@booking.com',
      passwordHash: 'Password123!',
      role: 'admin',
    });

    userAToken = signToken(userA);
    userBToken = signToken(userB);
    adminToken = signToken(admin);
  });

  describe('Redis Distributed TTL Lock', () => {
    it('acquires a lock, blocks concurrent acquisition, and releases only with matching token', async () => {
      const lockKey = 'lock:event:test-1';
      const token1 = await acquireLock(lockKey, 5000, 1, 10);
      expect(token1).toBeTypeOf('string');

      // Second caller with 1 retry should fail to acquire while held
      const token2 = await acquireLock(lockKey, 5000, 1, 10);
      expect(token2).toBeNull();

      // Wrong token cannot release
      const wrongRelease = await releaseLock(lockKey, 'wrong-token');
      expect(wrongRelease).toBe(false);

      // Correct token releases
      const rightRelease = await releaseLock(lockKey, token1);
      expect(rightRelease).toBe(true);

      // Now a new caller can acquire
      const token3 = await acquireLock(lockKey, 5000, 1, 10);
      expect(token3).toBeTypeOf('string');
      await releaseLock(lockKey, token3);
    });
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, decrements seatsAvailable, and snapshots totalPrice', async () => {
      const event = await Event.create({
        eventCode: 'BOOK-01',
        name: 'Jazz Night',
        venue: 'Blue Note',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 50,
        seatsAvailable: 10,
      });

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.booking).toMatchObject({
        tickets: 3,
        totalPrice: 150,
        status: 'confirmed',
      });
      expect(res.body.booking.bookedAt).toBeDefined();

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.seatsAvailable).toBe(7);

      // Admin updates ticketPrice later -> existing booking totalPrice must remain 150
      await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 100 });

      const storedBooking = await Booking.findById(res.body.booking._id);
      expect(storedBooking.totalPrice).toBe(150);
    });

    it('rejects invalid ticket counts (0, negative, decimal, non-number) without changing seats', async () => {
      const event = await Event.create({
        eventCode: 'BOOK-02',
        name: 'Theater Show',
        venue: 'Royal Hall',
        category: 'theatre',
        dateTime: futureDate(5),
        ticketPrice: 40,
        seatsAvailable: 10,
      });

      for (const badTickets of [0, -2, 1.5, '2', null, undefined]) {
        const res = await request(app)
          .post(`/api/events/${event._id}/book`)
          .set('Authorization', `Bearer ${userAToken}`)
          .send({ tickets: badTickets });
        expect(res.status).toBe(400);
      }

      const unchanged = await Event.findById(event._id);
      expect(unchanged.seatsAvailable).toBe(10);
    });

    it('rejects booking when requested tickets exceed seatsAvailable', async () => {
      const event = await Event.create({
        eventCode: 'BOOK-03',
        name: 'Limited Show',
        venue: 'Small Room',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 30,
        seatsAvailable: 2,
      });

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(400);
      const unchanged = await Event.findById(event._id);
      expect(unchanged.seatsAvailable).toBe(2);
    });

    it('rejects booking for past events with 400', async () => {
      const pastEvent = await Event.create({
        eventCode: 'PAST-BOOK',
        name: 'Old Concert',
        venue: 'Old Venue',
        category: 'concert',
        dateTime: pastDate(1),
        ticketPrice: 25,
        seatsAvailable: 50,
      });

      const res = await request(app)
        .post(`/api/events/${pastEvent._id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      const unchanged = await Event.findById(pastEvent._id);
      expect(unchanged.seatsAvailable).toBe(50);
    });

    it('prevents overselling under concurrent booking requests', async () => {
      const event = await Event.create({
        eventCode: 'RACE-01',
        name: 'Hot Ticket',
        venue: 'Arena',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 100,
        seatsAvailable: 2,
      });

      const [res1, res2] = await Promise.all([
        request(app)
          .post(`/api/events/${event._id}/book`)
          .set('Authorization', `Bearer ${userAToken}`)
          .send({ tickets: 2 }),
        request(app)
          .post(`/api/events/${event._id}/book`)
          .set('Authorization', `Bearer ${userBToken}`)
          .send({ tickets: 2 }),
      ]);

      const statuses = [res1.status, res2.status].sort();
      expect(statuses[0]).toBe(201);
      expect(statuses[1]).toBeGreaterThanOrEqual(400);

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.seatsAvailable).toBe(0);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the logged-in user bookings populated with event details', async () => {
      const event = await Event.create({
        eventCode: 'ME-01',
        name: 'My Event',
        venue: 'Center',
        category: 'conference',
        dateTime: futureDate(4),
        ticketPrice: 75,
        seatsAvailable: 20,
      });

      await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userBToken}`)
        .send({ tickets: 1 });

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userAToken}`);

      expect(res.status).toBe(200);
      expect(res.body.bookings).toHaveLength(1);
      expect(res.body.bookings[0].tickets).toBe(2);
      expect(res.body.bookings[0].totalPrice).toBe(150);
      expect(res.body.bookings[0].event.eventCode).toBe('ME-01');
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels a confirmed booking before event starts and restores seats', async () => {
      const event = await Event.create({
        eventCode: 'CANC-01',
        name: 'Cancellable Event',
        venue: 'Hall',
        category: 'theatre',
        dateTime: futureDate(5),
        ticketPrice: 60,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 4 });

      const bookingId = bookRes.body.booking._id;

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('cancelled');

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.seatsAvailable).toBe(10);
    });

    it('rejects cancelling a booking twice', async () => {
      const event = await Event.create({
        eventCode: 'CANC-02',
        name: 'Event',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 30,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 2 });

      const bookingId = bookRes.body.booking._id;

      await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`);

      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`);

      expect(secondCancel.status).toBe(400);
      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent.seatsAvailable).toBe(10);
    });

    it('prevents another user from cancelling someone else booking (403)', async () => {
      const event = await Event.create({
        eventCode: 'CANC-03',
        name: 'Event',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 30,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 2 });

      const res = await request(app)
        .post(`/api/bookings/${bookRes.body.booking._id}/cancel`)
        .set('Authorization', `Bearer ${userBToken}`);

      expect(res.status).toBe(403);
    });

    it('prevents cancelling a booking after the event has started (400)', async () => {
      const event = await Event.create({
        eventCode: 'CANC-04',
        name: 'Started Event',
        venue: 'Hall',
        category: 'sports',
        dateTime: pastDate(1),
        ticketPrice: 50,
        seatsAvailable: 10,
      });

      const booking = await Booking.create({
        user: userA._id,
        event: event._id,
        tickets: 2,
        totalPrice: 100,
        status: 'confirmed',
      });

      const res = await request(app)
        .post(`/api/bookings/${booking._id}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`);

      expect(res.status).toBe(400);
    });
  });
});
