import mongoose from 'mongoose';
import Event from '../models/Event.js';
import { AppError } from '../utils/AppError.js';
import { getCache, setCache, invalidateCachePattern } from './cache.service.js';
import { releaseExpiredHolds } from './booking.service.js';

export const UPCOMING_EVENTS_CACHE_PREFIX = 'events:upcoming:';

function validateVenueCapacity(venueType, seatsAvailable) {
  if (!venueType) return;

  if (venueType === 'stadium_arena') {
    if (seatsAvailable <= 10000) {
      throw new AppError('Stadium & Arenas must have more than 10,000 seats', 400);
    }
  } else if (venueType === 'cinema_hall') {
    if (seatsAvailable < 150 || seatsAvailable > 500) {
      throw new AppError('Cinemas & Halls must have between 150 and 500 seats', 400);
    }
  } else {
    throw new AppError("venueType must be 'stadium_arena' or 'cinema_hall'", 400);
  }
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assertValidObjectId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid event ID format', 400);
  }
}

/**
 * Invalidates all cached upcoming-event pages.
 */
export async function invalidateEventsCache() {
  await invalidateCachePattern(`${UPCOMING_EVENTS_CACHE_PREFIX}*`);
}

/**
 * Creates a new event after validating fields and uniqueness of eventCode.
 */
export async function createEvent(payload) {
  const { eventCode, name, venue, venueType, category, dateTime, ticketPrice, seatsAvailable } =
    payload || {};

  if (!eventCode || typeof eventCode !== 'string' || !eventCode.trim()) {
    throw new AppError('Event code is required', 400);
  }
  if (typeof ticketPrice !== 'number' || Number.isNaN(ticketPrice) || ticketPrice < 0) {
    throw new AppError('Ticket price must be a non-negative number', 400);
  }
  if (!Number.isInteger(seatsAvailable) || seatsAvailable < 0) {
    throw new AppError('Seats available must be a whole number of at least 0', 400);
  }
  validateVenueCapacity(venueType, seatsAvailable);

  const parsedDate = new Date(dateTime);
  if (!dateTime || Number.isNaN(parsedDate.getTime())) {
    throw new AppError('Valid event date and time are required', 400);
  }

  const existing = await Event.findOne({ eventCode: eventCode.trim() });
  if (existing) {
    throw new AppError(`Event code '${eventCode.trim()}' already exists`, 409);
  }

  const event = await Event.create({
    eventCode: eventCode.trim(),
    name,
    venue,
    ...(venueType ? { venueType } : {}),
    category,
    dateTime: parsedDate,
    ticketPrice,
    seatsAvailable,
  });

  await invalidateEventsCache();
  return event.toJSON();
}

/**
 * Lists upcoming events (dateTime > now) with pagination and Redis cache-aside.
 */
export async function listUpcomingEvents({ page = 1, limit = 20 } = {}) {
  await releaseExpiredHolds();

  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  const cacheKey = `${UPCOMING_EVENTS_CACHE_PREFIX}p${safePage}:l${safeLimit}`;

  const cached = await getCache(cacheKey);
  if (cached) {
    return cached;
  }

  const now = new Date();
  const filter = { dateTime: { $gt: now } };
  const skip = (safePage - 1) * safeLimit;

  const [events, total] = await Promise.all([
    Event.find(filter).sort({ dateTime: 1 }).skip(skip).limit(safeLimit).lean(),
    Event.countDocuments(filter),
  ]);

  const result = {
    events,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit) || 1,
    },
  };

  await setCache(cacheKey, result, 60);
  return result;
}

/**
 * Searches upcoming events by name, venue, category, date range, or price range.
 */
export async function searchEvents(query = {}) {
  await releaseExpiredHolds();

  const { name, venue, category, startDate, endDate, minPrice, maxPrice, page = 1, limit = 20 } =
    query;

  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  const skip = (safePage - 1) * safeLimit;

  const filter = {};

  if (typeof name === 'string' && name.trim()) {
    filter.name = { $regex: escapeRegex(name.trim()), $options: 'i' };
  }
  if (typeof venue === 'string' && venue.trim()) {
    filter.venue = { $regex: escapeRegex(venue.trim()), $options: 'i' };
  }
  if (typeof category === 'string' && category.trim()) {
    filter.category = category.trim().toLowerCase();
  }

  // Date range filtering (defaults to upcoming events if no startDate is given)
  const dateFilter = {};
  if (startDate) {
    const start = new Date(startDate);
    if (Number.isNaN(start.getTime())) {
      throw new AppError('Invalid startDate parameter', 400);
    }
    dateFilter.$gte = start;
  } else {
    dateFilter.$gt = new Date();
  }

  if (endDate) {
    const end = new Date(endDate);
    if (Number.isNaN(end.getTime())) {
      throw new AppError('Invalid endDate parameter', 400);
    }
    dateFilter.$lte = end;
  }
  filter.dateTime = dateFilter;

  // Price range filtering
  if (minPrice !== undefined && minPrice !== '') {
    const min = Number(minPrice);
    if (Number.isNaN(min) || min < 0) {
      throw new AppError('Invalid minPrice parameter', 400);
    }
    filter.ticketPrice = { ...filter.ticketPrice, $gte: min };
  }
  if (maxPrice !== undefined && maxPrice !== '') {
    const max = Number(maxPrice);
    if (Number.isNaN(max) || max < 0) {
      throw new AppError('Invalid maxPrice parameter', 400);
    }
    filter.ticketPrice = { ...filter.ticketPrice, $lte: max };
  }

  const [events, total] = await Promise.all([
    Event.find(filter).sort({ dateTime: 1 }).skip(skip).limit(safeLimit).lean(),
    Event.countDocuments(filter),
  ]);

  return {
    events,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit) || 1,
    },
  };
}

/**
 * Updates an event by ID while enforcing unique eventCode across other events.
 */
export async function updateEvent(id, payload) {
  assertValidObjectId(id);

  const event = await Event.findById(id);
  if (!event) {
    throw new AppError('Event not found', 404);
  }

  const allowedFields = [
    'eventCode',
    'name',
    'venue',
    'venueType',
    'category',
    'dateTime',
    'ticketPrice',
    'seatsAvailable',
  ];

  if (payload?.eventCode !== undefined) {
    const trimmedCode = String(payload.eventCode).trim();
    if (!trimmedCode) {
      throw new AppError('Event code cannot be empty', 400);
    }
    const conflict = await Event.findOne({
      eventCode: trimmedCode,
      _id: { $ne: id },
    });
    if (conflict) {
      throw new AppError(`Event code '${trimmedCode}' already exists`, 409);
    }
    event.eventCode = trimmedCode;
  }

  if (payload?.ticketPrice !== undefined) {
    if (typeof payload.ticketPrice !== 'number' || payload.ticketPrice < 0) {
      throw new AppError('Ticket price must be a non-negative number', 400);
    }
  }

  if (payload?.seatsAvailable !== undefined) {
    if (!Number.isInteger(payload.seatsAvailable) || payload.seatsAvailable < 0) {
      throw new AppError('Seats available must be a whole number of at least 0', 400);
    }
  }

  const nextVenueType = payload?.venueType !== undefined ? payload.venueType : event.venueType;
  const nextSeats =
    payload?.seatsAvailable !== undefined ? payload.seatsAvailable : event.seatsAvailable;
  if (payload?.venueType !== undefined || (event.venueType && payload?.seatsAvailable !== undefined)) {
    validateVenueCapacity(nextVenueType, nextSeats);
  }

  for (const field of allowedFields) {
    if (field !== 'eventCode' && payload?.[field] !== undefined) {
      event[field] = payload[field];
    }
  }

  await event.save();
  await invalidateEventsCache();
  return event.toJSON();
}

/**
 * Deletes an event by ID.
 */
export async function deleteEvent(id) {
  assertValidObjectId(id);

  const deleted = await Event.findByIdAndDelete(id);
  if (!deleted) {
    throw new AppError('Event not found', 404);
  }

  await invalidateEventsCache();
  return deleted.toJSON();
}

/**
 * Atomically adds seats to an existing event.
 */
export async function addSeatsToEvent(id, seats) {
  assertValidObjectId(id);

  if (!Number.isInteger(seats) || seats < 1) {
    throw new AppError('Seats to add must be a whole number of at least 1', 400);
  }

  const updated = await Event.findByIdAndUpdate(
    id,
    { $inc: { seatsAvailable: seats } },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new AppError('Event not found', 404);
  }

  await invalidateEventsCache();
  return updated.toJSON();
}
