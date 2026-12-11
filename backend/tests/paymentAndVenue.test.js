import request from 'supertest';
import { describe, it, expect, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import Event from '../src/models/Event.js';
import PendingHold from '../src/models/PendingHold.js';
import { signToken } from '../src/services/auth.service.js';
import { getRedisClient } from '../src/config/redis.js';

describe('Admin Restrictions, Venue Types, 2-Min Seat Hold & Dummy Razorpay Flow', () => {
  const app = createApp();
  let adminToken;
  let userToken;
  let userId;

  const futureDate = (daysAhead = 5) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    const admin = await User.create({
      name: 'Admin User',
      email: 'admin@venue.com',
      passwordHash: 'Password123!',
      role: 'admin',
    });
    const user = await User.create({
      name: 'Standard User',
      email: 'user@venue.com',
      passwordHash: 'Password123!',
      role: 'user',
    });

    adminToken = signToken(admin);
    userToken = signToken(user);
    userId = user._id;
  });

  describe('Admin Cannot Book Events', () => {
    it('rejects admin from POST /api/events/:id/book with 403', async () => {
      const event = await Event.create({
        eventCode: 'ADM-NO-BOOK',
        name: 'Concert',
        venue: 'Arena',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 50,
        seatsAvailable: 200,
      });

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(403);
      const unchanged = await Event.findById(event._id);
      expect(unchanged.seatsAvailable).toBe(200);
    });

    it('rejects admin from POST /api/events/:id/hold with 403', async () => {
      const event = await Event.create({
        eventCode: 'ADM-NO-HOLD',
        name: 'Concert',
        venue: 'Arena',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 50,
        seatsAvailable: 200,
      });

      const res = await request(app)
        .post(`/api/events/${event._id}/hold`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(403);
    });
  });

  describe('Venue Type Capacity Rules', () => {
    it('requires > 10000 seats for stadium_arena', async () => {
      const badRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'STAD-BAD',
          name: 'Small Stadium',
          venue: 'Wembley',
          venueType: 'stadium_arena',
          category: 'sports',
          dateTime: futureDate(10),
          ticketPrice: 100,
          seatsAvailable: 5000,
        });
      expect(badRes.status).toBe(400);

      const goodRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'STAD-OK',
          name: 'World Cup Final',
          venue: 'Wembley Stadium',
          venueType: 'stadium_arena',
          category: 'sports',
          dateTime: futureDate(10),
          ticketPrice: 150,
          seatsAvailable: 15000,
        });
      expect(goodRes.status).toBe(201);
      expect(goodRes.body.event.venueType).toBe('stadium_arena');
    });

    it('requires 150 to 500 seats for cinema_hall', async () => {
      const tooSmall = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'HALL-SMALL',
          name: 'Indie Screening',
          venue: 'PVR Hall 1',
          venueType: 'cinema_hall',
          category: 'theatre',
          dateTime: futureDate(10),
          ticketPrice: 20,
          seatsAvailable: 100,
        });
      expect(tooSmall.status).toBe(400);

      const tooBig = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'HALL-BIG',
          name: 'Indie Screening',
          venue: 'PVR Hall 2',
          venueType: 'cinema_hall',
          category: 'theatre',
          dateTime: futureDate(10),
          ticketPrice: 20,
          seatsAvailable: 600,
        });
      expect(tooBig.status).toBe(400);

      const goodHall = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'HALL-OK',
          name: 'IMAX Premiere',
          venue: 'IMAX Hall 3',
          venueType: 'cinema_hall',
          category: 'theatre',
          dateTime: futureDate(10),
          ticketPrice: 25,
          seatsAvailable: 250,
        });
      expect(goodHall.status).toBe(201);
      expect(goodHall.body.event.venueType).toBe('cinema_hall');
    });
  });

  describe('2-Minute Seat Hold & Dummy Razorpay Payment Flow', () => {
    it('locks seats for 2 minutes in Redis, creates a dummy Razorpay order, and confirms payment with ticketCode', async () => {
      const event = await Event.create({
        eventCode: 'RZP-01',
        name: 'Coldplay Live',
        venue: 'DY Patil Stadium',
        venueType: 'stadium_arena',
        category: 'concert',
        dateTime: futureDate(7),
        ticketPrice: 200,
        seatsAvailable: 12000,
      });

      const holdRes = await request(app)
        .post(`/api/events/${event._id}/hold`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(holdRes.status).toBe(201);
      expect(holdRes.body.hold).toBeDefined();
      expect(holdRes.body.hold.holdId).toBeTypeOf('string');
      expect(holdRes.body.hold.ttlSeconds).toBe(120);
      expect(holdRes.body.order).toMatchObject({
        amount: 60000,
        currency: 'INR',
      });
      expect(holdRes.body.order.id).toMatch(/^order_dummy_/);

      // Seats are decremented immediately during the 2-min hold
      const duringHold = await Event.findById(event._id);
      expect(duringHold.seatsAvailable).toBe(11997);

      // Verify Redis hold key exists with TTL <= 120
      const redis = getRedisClient();
      const ttl = await redis.ttl(`hold:${holdRes.body.hold.holdId}`);
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(120);

      // Confirm dummy Razorpay payment
      const confirmRes = await request(app)
        .post('/api/bookings/confirm-payment')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          holdId: holdRes.body.hold.holdId,
          razorpayOrderId: holdRes.body.order.id,
          razorpayPaymentId: 'pay_dummy_123456',
        });

      expect(confirmRes.status).toBe(201);
      expect(confirmRes.body.booking.status).toBe('confirmed');
      expect(confirmRes.body.booking.tickets).toBe(3);
      expect(confirmRes.body.booking.totalPrice).toBe(600);
      expect(confirmRes.body.booking.paymentId).toBe('pay_dummy_123456');
      expect(confirmRes.body.booking.ticketCode).toMatch(/^TKT-/);
    });

    it('releases locked seats when user cancels payment hold', async () => {
      const event = await Event.create({
        eventCode: 'RZP-REL',
        name: 'Theater Play',
        venue: 'City Hall',
        venueType: 'cinema_hall',
        category: 'theatre',
        dateTime: futureDate(5),
        ticketPrice: 30,
        seatsAvailable: 200,
      });

      const holdRes = await request(app)
        .post(`/api/events/${event._id}/hold`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });

      const afterHold = await Event.findById(event._id);
      expect(afterHold.seatsAvailable).toBe(196);

      const releaseRes = await request(app)
        .post(`/api/bookings/hold/${holdRes.body.hold.holdId}/release`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(releaseRes.status).toBe(200);
      const afterRelease = await Event.findById(event._id);
      expect(afterRelease.seatsAvailable).toBe(200);
    });

    it('rejects payment confirmation and restores seats if 2-min hold has expired', async () => {
      const event = await Event.create({
        eventCode: 'RZP-EXP',
        name: 'Cinema Show',
        venue: 'Hall 1',
        venueType: 'cinema_hall',
        category: 'theatre',
        dateTime: futureDate(5),
        ticketPrice: 20,
        seatsAvailable: 195,
      });

      const expiredHold = await PendingHold.create({
        holdId: 'hold_expired_123',
        user: userId,
        event: event._id,
        tickets: 5,
        totalPrice: 100,
        orderId: 'order_dummy_exp',
        expiresAt: new Date(Date.now() - 10_000),
        status: 'held',
      });

      const res = await request(app)
        .post('/api/bookings/confirm-payment')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          holdId: expiredHold.holdId,
          razorpayOrderId: 'order_dummy_exp',
          razorpayPaymentId: 'pay_dummy_late',
        });

      expect(res.status).toBe(410);
      const restored = await Event.findById(event._id);
      expect(restored.seatsAvailable).toBe(200);
    });

    it('prevents rebooking or re-locking seats that are already booked or held, and exposes occupied-seats', async () => {
      const user2 = await User.create({
        name: 'Second User',
        email: 'user2@venue.com',
        passwordHash: 'Password123!',
        role: 'user',
      });
      const user2Token = signToken(user2);

      const event = await Event.create({
        eventCode: 'SEAT-LOCK-01',
        name: 'Seat Lock Test',
        venue: 'PVR Hall 1',
        venueType: 'cinema_hall',
        category: 'theatre',
        dateTime: futureDate(5),
        ticketPrice: 50,
        seatsAvailable: 200,
      });

      // User 1 holds A1, A2
      const hold1 = await request(app)
        .post(`/api/events/${event._id}/hold`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2, seats: ['A1', 'A2'] });
      expect(hold1.status).toBe(201);

      // occupied-seats should include A1, A2 while held
      const occWhileHeld = await request(app)
        .get(`/api/events/${event._id}/occupied-seats`)
        .set('Authorization', `Bearer ${user2Token}`);
      expect(occWhileHeld.status).toBe(200);
      expect(occWhileHeld.body.occupiedSeats).toEqual(expect.arrayContaining(['A1', 'A2']));

      // User 2 cannot hold A2 while locked by User 1
      const hold2 = await request(app)
        .post(`/api/events/${event._id}/hold`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ tickets: 1, seats: ['A2'] });
      expect(hold2.status).toBe(409);

      // User 1 confirms payment -> A1, A2 are now permanently booked
      const confirm1 = await request(app)
        .post('/api/bookings/confirm-payment')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          holdId: hold1.body.hold.holdId,
          razorpayOrderId: hold1.body.order.id,
          razorpayPaymentId: 'pay_dummy_seat1',
        });
      expect(confirm1.status).toBe(201);

      // User 2 still cannot hold or book A1
      const holdAfterBook = await request(app)
        .post(`/api/events/${event._id}/hold`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ tickets: 1, seats: ['A1'] });
      expect(holdAfterBook.status).toBe(409);

      const directBookAfter = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ tickets: 1, seats: ['A1'] });
      expect(directBookAfter.status).toBe(409);
    });
  });
});
