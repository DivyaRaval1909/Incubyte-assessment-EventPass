import * as bookingService from '../services/booking.service.js';

export async function bookEvent(req, res, next) {
  try {
    const { tickets, seats } = req.body || {};
    const booking = await bookingService.bookTickets({
      userId: req.user.id,
      eventId: req.params.id,
      tickets,
      seats,
    });
    res.status(201).json({ success: true, booking });
  } catch (err) {
    next(err);
  }
}

export async function getMyBookings(req, res, next) {
  try {
    const { page, limit } = req.query;
    const result = await bookingService.getMyBookings(req.user.id, { page, limit });
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function cancelBooking(req, res, next) {
  try {
    const booking = await bookingService.cancelBooking({
      userId: req.user.id,
      bookingId: req.params.id,
    });
    res.status(200).json({ success: true, booking });
  } catch (err) {
    next(err);
  }
}

export async function holdSeats(req, res, next) {
  try {
    const { tickets, seats } = req.body || {};
    const result = await bookingService.holdSeatsForPayment({
      userId: req.user.id,
      eventId: req.params.id,
      tickets,
      seats,
    });
    res.status(201).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function confirmPayment(req, res, next) {
  try {
    const { holdId, razorpayOrderId, razorpayPaymentId } = req.body || {};
    const booking = await bookingService.confirmDummyPayment({
      userId: req.user.id,
      holdId,
      razorpayOrderId,
      razorpayPaymentId,
    });
    res.status(201).json({ success: true, booking });
  } catch (err) {
    next(err);
  }
}

export async function releaseHold(req, res, next) {
  try {
    const result = await bookingService.releaseSeatHold({
      userId: req.user.id,
      holdId: req.params.holdId,
    });
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function getOccupiedSeats(req, res, next) {
  try {
    const occupiedSeats = await bookingService.getOccupiedSeats(req.params.id);
    res.status(200).json({ success: true, occupiedSeats });
  } catch (err) {
    next(err);
  }
}
