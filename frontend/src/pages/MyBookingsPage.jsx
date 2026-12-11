import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin } from 'lucide-react';
import apiClient from '../api/client';
import { useToast } from '../components/ui/Toast';
import Button from '../components/ui/Button';
import { SkeletonRow } from '../components/ui/Skeleton';

export default function MyBookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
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
      showToast('Booking cancelled and seats returned to inventory.');
      fetchBookings();
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not cancel booking';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-white">
          My Bookings
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Review your reservations, seat numbers, and manage cancellations.
        </p>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        {loading ? (
          <div>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </div>
        ) : bookings.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">No bookings yet</p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Browse upcoming events to reserve your first seats.
            </p>
            <Link to="/" className="mt-4 inline-block">
              <Button variant="secondary" size="sm">
                Browse events
              </Button>
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {bookings.map((b) => {
              const ev = b.event;
              const eventStarted = ev ? new Date(ev.dateTime) <= new Date() : true;
              const canCancel = b.status === 'confirmed' && !eventStarted;
              const isConfirmed = b.status === 'confirmed';

              return (
                <div
                  key={b._id}
                  className="flex flex-col justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isConfirmed ? 'bg-emerald-500' : 'bg-zinc-400 dark:bg-zinc-600'
                          }`}
                        />
                        {isConfirmed ? 'Confirmed' : 'Cancelled'}
                      </span>

                      {b.ticketCode && (
                        <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {b.ticketCode}
                        </span>
                      )}

                      {ev && (
                        <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                          {ev.eventCode}
                        </span>
                      )}
                    </div>

                    <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                      {ev ? ev.name : 'Event Unavailable'}
                    </h2>

                    {ev && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" />
                          {ev.venue}
                        </span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" />
                          {new Date(ev.dateTime).toLocaleString()}
                        </span>
                      </div>
                    )}

                    <p className="text-xs text-zinc-400 dark:text-zinc-500">
                      Booked {new Date(b.bookedAt).toLocaleString()}
                      {b.seats?.length > 0 && (
                        <span className="ml-2 font-mono text-zinc-600 dark:text-zinc-300">
                          • Seats: {b.seats.join(', ')}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-5 border-t border-zinc-100 pt-3 dark:border-zinc-800/80 sm:justify-end sm:border-t-0 sm:pt-0">
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-semibold tabular-nums text-zinc-950 dark:text-white">
                        ₹{Number(b.totalPrice).toFixed(2)}
                      </p>
                      <p className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                        {b.tickets} {b.tickets === 1 ? 'ticket' : 'tickets'}
                      </p>
                    </div>

                    {canCancel && (
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={cancellingId === b._id}
                        onClick={() => handleCancel(b._id)}
                      >
                        {cancellingId === b._id ? 'Cancelling...' : 'Cancel'}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
