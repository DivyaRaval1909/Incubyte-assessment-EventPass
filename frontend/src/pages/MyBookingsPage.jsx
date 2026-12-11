import { useCallback, useEffect, useState } from 'react';
import { Calendar, MapPin, XCircle } from 'lucide-react';
import apiClient from '../api/client';

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [cancellingId, setCancellingId] = useState(null);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/bookings/me');
      setBookings(res.data.bookings || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleCancel = async (bookingId) => {
    setCancellingId(bookingId);
    setError('');
    try {
      await apiClient.post(`/bookings/${bookingId}/cancel`);
      setToast('Booking cancelled and seats restored.');
      setTimeout(() => setToast(''), 5000);
      fetchBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not cancel booking');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-white">My Bookings</h1>
        <p className="mt-1 text-slate-400">
          View your ticket reservations and manage upcoming cancellations.
        </p>
      </div>

      {toast && (
        <div className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-300">
          {toast}
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/50"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-12 text-center">
          <p className="text-lg font-medium text-slate-300">No bookings yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Head to the Events dashboard to book your first ticket.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => {
            const ev = b.event;
            const eventStarted = ev ? new Date(ev.dateTime) <= new Date() : true;
            const canCancel = b.status === 'confirmed' && !eventStarted;

            return (
              <div
                key={b._id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-6 sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                        b.status === 'confirmed'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {b.status}
                    </span>
                    {b.ticketCode && (
                      <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-300">
                        {b.ticketCode}
                      </span>
                    )}
                    {ev && (
                      <span className="font-mono text-xs text-slate-500">{ev.eventCode}</span>
                    )}
                  </div>

                  <h2 className="text-lg font-bold text-white">
                    {ev ? ev.name : 'Event Unavailable'}
                  </h2>

                  {ev && (
                    <div className="flex flex-wrap gap-4 text-sm text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-slate-500" />
                        {ev.venue}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-slate-500" />
                        {new Date(ev.dateTime).toLocaleString()}
                      </span>
                    </div>
                  )}

                  <p className="text-xs text-slate-500">
                    Booked on {new Date(b.bookedAt).toLocaleString()}
                    {b.seats?.length > 0 && (
                      <span className="ml-2 font-mono text-indigo-300">
                        • Seats: {b.seats.join(', ')}
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-6 border-t border-slate-800 pt-4 sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <p className="text-sm font-medium text-slate-300">
                      {b.tickets} {b.tickets === 1 ? 'ticket' : 'tickets'}
                    </p>
                    <p className="text-xl font-bold text-emerald-400">
                      ₹{Number(b.totalPrice).toFixed(2)}
                    </p>
                  </div>

                  {canCancel && (
                    <button
                      onClick={() => handleCancel(b._id)}
                      disabled={cancellingId === b._id}
                      className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="h-4 w-4" />
                      {cancellingId === b._id ? 'Cancelling...' : 'Cancel'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
