import crypto from 'crypto';
import mongoose from 'mongoose';
import Event from '../models/Event.js';
import Booking from '../models/Booking.js';
import PendingHold from '../models/PendingHold.js';
import { AppError } from '../utils/AppError.js';
import { acquireLock, releaseLock } from './lock.service.js';
import { invalidateCachePattern } from './cache.service.js';
import { getRedisClient } from '../config/redis.js';

export const HOLD_TTL_SECONDS = 120; // 2 minutes seat lock for payment
const UPCOMING_CACHE_PATTERN = 'events:upcoming:*';

function assertValidObjectId(id, label = 'ID') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label} format`, 400);
  }
}

function generateTicketCode() {
  return `TKT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

/**
 * Validates that requested seat labels match ticket count and are not already booked or held.
 */
async function assertNoSeatConflicts(eventId, seats, tickets) {
  if (!Array.isArray(seats) || seats.length === 0) {
    return [];
  }

  const normalized = [...new Set(seats.map((s) => String(s).trim()).filter(Boolean))];
  if (normalized.length !== tickets) {
    throw new AppError('Selected seats must be unique and match the ticket count', 400);
  }

  const now = new Date();
  const [bookedDocs, heldDocs] = await Promise.all([
    Booking.find({ event: eventId, status: 'confirmed', seats: { $in: normalized } }, 'seats').lean(),
    PendingHold.find(
      { event: eventId, status: 'held', expiresAt: { $gt: now }, seats: { $in: normalized } },
      'seats'
    ).lean(),
  ]);

  const occupied = new Set();
  for (const doc of [...bookedDocs, ...heldDocs]) {
    for (const s of doc.seats || []) {
      if (normalized.includes(s)) {
        occupied.add(s);
      }
    }
  }

  if (occupied.size > 0) {
    throw new AppError(
      `Seat(s) ${[...occupied].join(', ')} are already booked or currently locked`,
      409
    );
  }

  return normalized;
}

/**
 * Returns all currently booked or actively held seat labels for an event.
 */
export async function getOccupiedSeats(eventId) {
  assertValidObjectId(eventId, 'event ID');
  await releaseExpiredHolds(eventId);

  const now = new Date();
  const [bookedDocs, heldDocs] = await Promise.all([
    Booking.find({ event: eventId, status: 'confirmed' }, 'seats').lean(),
    PendingHold.find({ event: eventId, status: 'held', expiresAt: { $gt: now } }, 'seats').lean(),
  ]);

  const occupied = new Set();
  for (const doc of [...bookedDocs, ...heldDocs]) {
    for (const s of doc.seats || []) {
      occupied.add(s);
    }
  }

  return [...occupied];
}

/**
 * Releases any expired 2-minute payment holds and restores their seats atomically.
 * @param {string | null} [eventId]
 */
export async function releaseExpiredHolds(eventId = null) {
  const now = new Date();
  const query = {
    status: 'held',
    expiresAt: { $lte: now },
  };
  if (eventId) {
    query.event = eventId;
  }

  const expiredList = await PendingHold.find(query).lean();
  if (expiredList.length === 0) {
    return 0;
  }

  let releasedCount = 0;
  for (const hold of expiredList) {
    const transitioned = await PendingHold.findOneAndUpdate(
      { _id: hold._id, status: 'held' },
      { $set: { status: 'expired' } },
      { new: true }
    );

    if (transitioned) {
      await Event.findByIdAndUpdate(hold.event, {
        $inc: { seatsAvailable: hold.tickets },
      });
      const redis = getRedisClient();
      if (redis) {
        await redis.del(`hold:${hold.holdId}`).catch(() => {});
      }
      releasedCount += 1;
    }
  }

  if (releasedCount > 0) {
    await invalidateCachePattern(UPCOMING_CACHE_PATTERN);
  }
  return releasedCount;
}

/**
 * Step 1 of Razorpay checkout: locks seats for 2 minutes in Redis + MongoDB
 * and returns a hold token + dummy Razorpay order.
 */
export async function holdSeatsForPayment({ userId, eventId, tickets, seats = [] }) {
  assertValidObjectId(eventId, 'event ID');

  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new AppError('Number of tickets must be a whole number of at least 1', 400);
  }

  await releaseExpiredHolds(eventId);

  const lockKey = `lock:event:${eventId}`;
  const lockToken = await acquireLock(lockKey, 5000, 15, 40);
  if (!lockToken) {
    throw new AppError('Event is currently busy, please try again shortly', 409);
  }

  try {
    const now = new Date();
    const existingEvent = await Event.findById(eventId);
    if (!existingEvent) {
      throw new AppError('Event not found', 404);
    }

    if (existingEvent.dateTime <= now) {
      throw new AppError('Cannot book tickets for an event that has already started or passed', 400);
    }

    if (existingEvent.seatsAvailable < tickets) {
      throw new AppError(
        `Only ${existingEvent.seatsAvailable} seat(s) available for this event`,
        400
      );
    }

    const validatedSeats = await assertNoSeatConflicts(eventId, seats, tickets);

    const updatedEvent = await Event.findOneAndUpdate(
      {
        _id: eventId,
        seatsAvailable: { $gte: tickets },
        dateTime: { $gt: now },
      },
      { $inc: { seatsAvailable: -tickets } },
      { new: true }
    );

    if (!updatedEvent) {
      throw new AppError('Insufficient seats available or event has already started', 400);
    }

    const totalPrice = Number((updatedEvent.ticketPrice * tickets).toFixed(2));
    const holdId = `hold_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const orderId = `order_dummy_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const expiresAt = new Date(Date.now() + HOLD_TTL_SECONDS * 1000);

    try {
      await PendingHold.create({
        holdId,
        user: userId,
        event: eventId,
        tickets,
        seats: validatedSeats,
        totalPrice,
        orderId,
        expiresAt,
        status: 'held',
      });

      const redis = getRedisClient();
      if (redis) {
        await redis.set(
          `hold:${holdId}`,
          JSON.stringify({ holdId, userId, eventId, tickets, orderId }),
          'EX',
          HOLD_TTL_SECONDS
        );
      }
    } catch (err) {
      await Event.findByIdAndUpdate(eventId, { $inc: { seatsAvailable: tickets } });
      throw err;
    }

    await invalidateCachePattern(UPCOMING_CACHE_PATTERN);

    return {
      hold: {
        holdId,
        eventId,
        tickets,
        totalPrice,
        expiresAt,
        ttlSeconds: HOLD_TTL_SECONDS,
      },
      order: {
        id: orderId,
        amount: Math.round(totalPrice * 100), // Razorpay amount in smallest currency unit
        currency: 'INR',
        key: 'rzp_test_dummy',
      },
    };
  } finally {
    await releaseLock(lockKey, lockToken);
  }
}

/**
 * Step 2 of Razorpay checkout: verifies the 2-minute hold and dummy payment,
 * then creates the confirmed Booking with a generated ticketCode.
 */
export async function confirmDummyPayment({
  userId,
  holdId,
  razorpayOrderId,
  razorpayPaymentId,
}) {
  if (!holdId || !razorpayOrderId || !razorpayPaymentId) {
    throw new AppError('holdId, razorpayOrderId, and razorpayPaymentId are required', 400);
  }

  const hold = await PendingHold.findOne({ holdId });
  if (!hold) {
    throw new AppError('Seat hold not found', 404);
  }

  if (hold.user.toString() !== userId) {
    throw new AppError('You are not authorized to confirm this payment', 403);
  }

  if (hold.status === 'completed') {
    throw new AppError('Payment has already been confirmed for this hold', 400);
  }

  if (hold.status === 'released') {
    throw new AppError('This seat hold was cancelled', 400);
  }

  if (hold.status === 'expired' || hold.expiresAt <= new Date()) {
    await releaseExpiredHolds(hold.event.toString());
    throw new AppError('Seat hold expired (2-minute window elapsed). Please try again.', 410);
  }

  if (hold.orderId !== razorpayOrderId) {
    throw new AppError('Invalid Razorpay order ID for this seat hold', 400);
  }

  const completedHold = await PendingHold.findOneAndUpdate(
    { _id: hold._id, status: 'held', expiresAt: { $gt: new Date() } },
    { $set: { status: 'completed' } },
    { new: true }
  );

  if (!completedHold) {
    await releaseExpiredHolds(hold.event.toString());
    throw new AppError('Seat hold expired (2-minute window elapsed). Please try again.', 410);
  }

  const redis = getRedisClient();
  if (redis) {
    await redis.del(`hold:${holdId}`).catch(() => {});
  }

  const booking = await Booking.create({
    user: userId,
    event: hold.event,
    tickets: hold.tickets,
    seats: hold.seats || [],
    totalPrice: hold.totalPrice,
    bookedAt: new Date(),
    status: 'confirmed',
    orderId: razorpayOrderId,
    paymentId: razorpayPaymentId,
    ticketCode: generateTicketCode(),
  });

  const populated = await Booking.findById(booking._id).populate('event').lean();
  return populated;
}

/**
 * Releases a 2-minute seat hold if the user cancels during payment.
 */
export async function releaseSeatHold({ userId, holdId }) {
  const hold = await PendingHold.findOne({ holdId });
  if (!hold) {
    throw new AppError('Seat hold not found', 404);
  }

  if (hold.user.toString() !== userId) {
    throw new AppError('You are not authorized to release this hold', 403);
  }

  if (hold.status !== 'held') {
    return { released: false, status: hold.status };
  }

  const released = await PendingHold.findOneAndUpdate(
    { _id: hold._id, status: 'held' },
    { $set: { status: 'released' } },
    { new: true }
  );

  if (released) {
    await Event.findByIdAndUpdate(hold.event, {
      $inc: { seatsAvailable: hold.tickets },
    });
    const redis = getRedisClient();
    if (redis) {
      await redis.del(`hold:${holdId}`).catch(() => {});
    }
    await invalidateCachePattern(UPCOMING_CACHE_PATTERN);
  }

  return { released: true };
}

/**
 * Direct booking endpoint (kept for API compatibility).
 * Uses Redis distributed TTL lock and MongoDB atomic conditional seat decrement.
 */
export async function bookTickets({ userId, eventId, tickets, seats = [] }) {
  assertValidObjectId(eventId, 'event ID');

  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new AppError('Number of tickets must be a whole number of at least 1', 400);
  }

  await releaseExpiredHolds(eventId);

  const lockKey = `lock:event:${eventId}`;
  const lockToken = await acquireLock(lockKey, 5000, 15, 40);
  if (!lockToken) {
    throw new AppError('Event is currently busy, please try again shortly', 409);
  }

  try {
    const now = new Date();
    const existingEvent = await Event.findById(eventId);
    if (!existingEvent) {
      throw new AppError('Event not found', 404);
    }

    if (existingEvent.dateTime <= now) {
      throw new AppError('Cannot book tickets for an event that has already started or passed', 400);
    }

    if (existingEvent.seatsAvailable < tickets) {
      throw new AppError(
        `Only ${existingEvent.seatsAvailable} seat(s) available for this event`,
        400
      );
    }

    const validatedSeats = await assertNoSeatConflicts(eventId, seats, tickets);

    const updatedEvent = await Event.findOneAndUpdate(
      {
        _id: eventId,
        seatsAvailable: { $gte: tickets },
        dateTime: { $gt: now },
      },
      { $inc: { seatsAvailable: -tickets } },
      { new: true }
    );

    if (!updatedEvent) {
      throw new AppError('Insufficient seats available or event has already started', 400);
    }

    const totalPrice = Number((updatedEvent.ticketPrice * tickets).toFixed(2));

    let booking;
    try {
      booking = await Booking.create({
        user: userId,
        event: eventId,
        tickets,
        seats: validatedSeats,
        totalPrice,
        bookedAt: new Date(),
        status: 'confirmed',
        ticketCode: generateTicketCode(),
      });
    } catch (err) {
      await Event.findByIdAndUpdate(eventId, { $inc: { seatsAvailable: tickets } });
      throw err;
    }

    await invalidateCachePattern(UPCOMING_CACHE_PATTERN);
    return booking.toJSON();
  } finally {
    await releaseLock(lockKey, lockToken);
  }
}

/**
 * Lists bookings belonging to the authenticated user, newest first.
 */
export async function getMyBookings(userId, { page = 1, limit = 20 } = {}) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  const skip = (safePage - 1) * safeLimit;

  const [bookings, total] = await Promise.all([
    Booking.find({ user: userId })
      .populate('event')
      .sort({ bookedAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Booking.countDocuments({ user: userId }),
  ]);

  return {
    bookings,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit) || 1,
    },
  };
}

/**
 * Cancels a confirmed booking owned by the requesting user before the event starts,
 * atomically returning its tickets to the event's available seats.
 */
export async function cancelBooking({ userId, bookingId }) {
  assertValidObjectId(bookingId, 'booking ID');

  const existing = await Booking.findById(bookingId);
  if (!existing) {
    throw new AppError('Booking not found', 404);
  }

  if (existing.user.toString() !== userId) {
    throw new AppError('You are not authorized to cancel this booking', 403);
  }

  if (existing.status === 'cancelled') {
    throw new AppError('Booking has already been cancelled', 400);
  }

  const eventId = existing.event.toString();
  const lockKey = `lock:event:${eventId}`;
  const lockToken = await acquireLock(lockKey, 5000, 15, 40);
  if (!lockToken) {
    throw new AppError('Event is currently busy, please try again shortly', 409);
  }

  try {
    const event = await Event.findById(eventId);
    if (!event) {
      throw new AppError('Associated event no longer exists', 404);
    }

    if (event.dateTime <= new Date()) {
      throw new AppError('Cannot cancel a booking after the event has started', 400);
    }

    const cancelledBooking = await Booking.findOneAndUpdate(
      {
        _id: bookingId,
        user: userId,
        status: 'confirmed',
      },
      { $set: { status: 'cancelled' } },
      { new: true }
    );

    if (!cancelledBooking) {
      throw new AppError('Booking has already been cancelled', 400);
    }

    await Event.findByIdAndUpdate(eventId, {
      $inc: { seatsAvailable: cancelledBooking.tickets },
    });

    await invalidateCachePattern(UPCOMING_CACHE_PATTERN);
    return cancelledBooking.toJSON();
  } finally {
    await releaseLock(lockKey, lockToken);
  }
}
