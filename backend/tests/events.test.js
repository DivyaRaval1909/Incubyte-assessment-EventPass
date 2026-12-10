import request from 'supertest';
import { describe, it, expect, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import Event from '../src/models/Event.js';
import { signToken } from '../src/services/auth.service.js';
import { getRedisClient } from '../src/config/redis.js';

describe('Events API', () => {
  const app = createApp();
  let adminToken;
  let userToken;

  const futureDate = (daysAhead = 5) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
  const pastDate = (daysAgo = 5) =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    const admin = await User.create({
      name: 'Admin',
      email: 'admin@events.com',
      passwordHash: 'AdminPass123!',
      role: 'admin',
    });
    const user = await User.create({
      name: 'Regular User',
      email: 'user@events.com',
      passwordHash: 'UserPass123!',
      role: 'user',
    });

    adminToken = signToken(admin);
    userToken = signToken(user);
  });

  describe('POST /api/events (Admin only)', () => {
    it('creates a new event when requested by an admin', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'CONF-2026',
          name: 'Tech Summit 2026',
          venue: 'Grand Hall',
          category: 'conference',
          dateTime: futureDate(10),
          ticketPrice: 99.5,
          seatsAvailable: 100,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.event).toMatchObject({
        eventCode: 'CONF-2026',
        name: 'Tech Summit 2026',
        venue: 'Grand Hall',
        category: 'conference',
        ticketPrice: 99.5,
        seatsAvailable: 100,
      });
    });

    it('rejects non-admin users with 403', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'CONF-2026',
          name: 'Tech Summit',
          venue: 'Hall',
          category: 'conference',
          dateTime: futureDate(5),
          ticketPrice: 50,
          seatsAvailable: 20,
        });

      expect(res.status).toBe(403);
    });

    it('rejects duplicate eventCode with 409', async () => {
      await Event.create({
        eventCode: 'DUP-01',
        name: 'First Event',
        venue: 'Arena A',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 50,
        seatsAvailable: 100,
      });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'DUP-01',
          name: 'Second Event',
          venue: 'Arena B',
          category: 'concert',
          dateTime: futureDate(6),
          ticketPrice: 60,
          seatsAvailable: 50,
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('rejects invalid ticketPrice or negative/decimal seatsAvailable with 400', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-01',
          name: 'Bad Event',
          venue: 'Hall',
          category: 'sports',
          dateTime: futureDate(5),
          ticketPrice: -10,
          seatsAvailable: 10.5,
        });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/events (Upcoming Events & Redis Caching)', () => {
    it('returns only upcoming events sorted by dateTime ascending', async () => {
      await Event.create([
        {
          eventCode: 'PAST-01',
          name: 'Past Concert',
          venue: 'Old Hall',
          category: 'concert',
          dateTime: pastDate(2),
          ticketPrice: 40,
          seatsAvailable: 10,
        },
        {
          eventCode: 'FUT-02',
          name: 'Later Conference',
          venue: 'Center B',
          category: 'conference',
          dateTime: futureDate(10),
          ticketPrice: 120,
          seatsAvailable: 50,
        },
        {
          eventCode: 'FUT-01',
          name: 'Soon Concert',
          venue: 'Center A',
          category: 'concert',
          dateTime: futureDate(2),
          ticketPrice: 60,
          seatsAvailable: 30,
        },
      ]);

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events[0].eventCode).toBe('FUT-01');
      expect(res.body.events[1].eventCode).toBe('FUT-02');
    });

    it('caches upcoming events in Redis and invalidates cache on mutation', async () => {
      await Event.create({
        eventCode: 'CACHE-01',
        name: 'Cached Event',
        venue: 'Main Stage',
        category: 'concert',
        dateTime: futureDate(4),
        ticketPrice: 50,
        seatsAvailable: 20,
      });

      const res1 = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res1.status).toBe(200);
      expect(res1.body.events).toHaveLength(1);

      const redis = getRedisClient();
      const keysBefore = await redis.keys('events:upcoming:*');
      expect(keysBefore.length).toBeGreaterThan(0);

      // Mutate via admin POST -> cache should be invalidated
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'CACHE-02',
          name: 'New Event',
          venue: 'Stage 2',
          category: 'theatre',
          dateTime: futureDate(6),
          ticketPrice: 75,
          seatsAvailable: 40,
        });

      const res2 = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res2.status).toBe(200);
      expect(res2.body.events).toHaveLength(2);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await Event.create([
        {
          eventCode: 'ROCK-01',
          name: 'Midnight Rock Live',
          venue: 'Madison Square',
          category: 'concert',
          dateTime: futureDate(5),
          ticketPrice: 80,
          seatsAvailable: 100,
        },
        {
          eventCode: 'TECH-01',
          name: 'AI Builders Conf',
          venue: 'Moscone Center',
          category: 'conference',
          dateTime: futureDate(15),
          ticketPrice: 250,
          seatsAvailable: 200,
        },
        {
          eventCode: 'SPORT-01',
          name: 'City Derby Finals',
          venue: 'National Stadium',
          category: 'sports',
          dateTime: futureDate(25),
          ticketPrice: 45,
          seatsAvailable: 500,
        },
      ]);
    });

    it('filters by name, venue, category, date range, and price range', async () => {
      const byName = await request(app)
        .get('/api/events/search?name=rock')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe('ROCK-01');

      const byVenue = await request(app)
        .get('/api/events/search?venue=moscone')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.body.events).toHaveLength(1);
      expect(byVenue.body.events[0].eventCode).toBe('TECH-01');

      const byCategory = await request(app)
        .get('/api/events/search?category=sports')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.body.events).toHaveLength(1);
      expect(byCategory.body.events[0].eventCode).toBe('SPORT-01');

      const byPrice = await request(app)
        .get('/api/events/search?minPrice=40&maxPrice=100')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPrice.body.events).toHaveLength(2);

      const byDate = await request(app)
        .get(`/api/events/search?startDate=${futureDate(10)}&endDate=${futureDate(20)}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDate.body.events).toHaveLength(1);
      expect(byDate.body.events[0].eventCode).toBe('TECH-01');
    });
  });

  describe('PUT /api/events/:id (Admin only)', () => {
    it('updates an event and allows keeping its own eventCode', async () => {
      const event = await Event.create({
        eventCode: 'UPD-01',
        name: 'Old Name',
        venue: 'Old Venue',
        category: 'theatre',
        dateTime: futureDate(7),
        ticketPrice: 30,
        seatsAvailable: 50,
      });

      const res = await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UPD-01',
          name: 'Updated Play',
          ticketPrice: 45,
        });

      expect(res.status).toBe(200);
      expect(res.body.event.name).toBe('Updated Play');
      expect(res.body.event.ticketPrice).toBe(45);
    });

    it('rejects updating eventCode to one used by another event with 409', async () => {
      const ev1 = await Event.create({
        eventCode: 'CODE-A',
        name: 'Event A',
        venue: 'Venue A',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 30,
        seatsAvailable: 10,
      });
      await Event.create({
        eventCode: 'CODE-B',
        name: 'Event B',
        venue: 'Venue B',
        category: 'concert',
        dateTime: futureDate(6),
        ticketPrice: 40,
        seatsAvailable: 10,
      });

      const res = await request(app)
        .put(`/api/events/${ev1._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'CODE-B' });

      expect(res.status).toBe(409);
    });

    it('returns 400 for invalid ObjectId and 404 for non-existent event', async () => {
      const badId = await request(app)
        .put('/api/events/not-a-valid-id')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'X' });
      expect(badId.status).toBe(400);

      const missing = await request(app)
        .put('/api/events/507f1f77bcf86cd799439011')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'X' });
      expect(missing.status).toBe(404);
    });
  });

  describe('DELETE /api/events/:id (Admin only)', () => {
    it('deletes an event when requested by admin', async () => {
      const event = await Event.create({
        eventCode: 'DEL-01',
        name: 'Delete Me',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 20,
        seatsAvailable: 10,
      });

      const res = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const found = await Event.findById(event._id);
      expect(found).toBeNull();
    });
  });

  describe('POST /api/events/:id/add-seats (Admin only)', () => {
    it('adds seats to an event atomically', async () => {
      const event = await Event.create({
        eventCode: 'SEATS-01',
        name: 'Expanding Event',
        venue: 'Arena',
        category: 'sports',
        dateTime: futureDate(8),
        ticketPrice: 55,
        seatsAvailable: 10,
      });

      const res = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(res.status).toBe(200);
      expect(res.body.event.seatsAvailable).toBe(60);
    });

    it('rejects non-integer, zero, or negative seats with 400', async () => {
      const event = await Event.create({
        eventCode: 'SEATS-02',
        name: 'Event',
        venue: 'Arena',
        category: 'sports',
        dateTime: futureDate(8),
        ticketPrice: 55,
        seatsAvailable: 10,
      });

      for (const badSeats of [0, -5, 2.5, '10', null]) {
        const res = await request(app)
          .post(`/api/events/${event._id}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: badSeats });
        expect(res.status).toBe(400);
      }
    });
  });
});
