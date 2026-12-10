import mongoose from 'mongoose';
import Event from '../models/Event.js';
import Booking from '../models/Booking.js';
import { AppError } from '../utils/AppError.js';
import { acquireLock, releaseLock } from './lock.service.js';
import { invalidateEventsCache } from './event.service.js';

function assertValidObjectId(id, label = 'ID') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label} format`, 400);
  }
}

/**
 * Books tickets for an event using a Redis distributed TTL lock
 * and an atomic MongoDB conditional seat decrement as defense-in-depth.
 */
export async function bookTickets({ userId, eventId, tickets }) {
  assertValidObjectId(eventId, 'event ID');

  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new AppError('Number of tickets must be a whole number of at least 1', 400);
  }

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

    // Atomic conditional update prevents overselling even if Redis lock is bypassed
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
        totalPrice,
        bookedAt: new Date(),
        status: 'confirmed',
      });
    } catch (err) {
      // Compensating rollback if booking persistence fails
      await Event.findByIdAndUpdate(eventId, { $inc: { seatsAvailable: tickets } });
      throw err;
    }

    await invalidateEventsCache();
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

    // Atomic state transition prevents double-cancellation race conditions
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

    await invalidateEventsCache();
    return cancelledBooking.toJSON();
  } finally {
    await releaseLock(lockKey, lockToken);
  }
}
