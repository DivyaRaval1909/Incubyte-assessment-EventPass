import * as eventService from '../services/event.service.js';

export async function createEvent(req, res, next) {
  try {
    const event = await eventService.createEvent(req.body);
    res.status(201).json({ success: true, event });
  } catch (err) {
    next(err);
  }
}

export async function listEvents(req, res, next) {
  try {
    const { page, limit } = req.query;
    const result = await eventService.listUpcomingEvents({ page, limit });
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function searchEvents(req, res, next) {
  try {
    const result = await eventService.searchEvents(req.query);
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function updateEvent(req, res, next) {
  try {
    const event = await eventService.updateEvent(req.params.id, req.body);
    res.status(200).json({ success: true, event });
  } catch (err) {
    next(err);
  }
}

export async function deleteEvent(req, res, next) {
  try {
    const event = await eventService.deleteEvent(req.params.id);
    res.status(200).json({ success: true, message: 'Event deleted successfully', event });
  } catch (err) {
    next(err);
  }
}

export async function addSeats(req, res, next) {
  try {
    const { seats } = req.body || {};
    const event = await eventService.addSeatsToEvent(req.params.id, seats);
    res.status(200).json({ success: true, event });
  } catch (err) {
    next(err);
  }
}
