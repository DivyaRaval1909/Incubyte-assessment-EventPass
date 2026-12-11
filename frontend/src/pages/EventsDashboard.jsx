import { useCallback, useEffect, useState } from 'react';
import { Search, RotateCcw, MapPin, Calendar, Users, Ticket } from 'lucide-react';
import apiClient from '../api/client';
import BookModal from '../components/BookModal';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = ['', 'concert', 'conference', 'sports', 'theatre'];

export default function EventsDashboard() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);

  const [filters, setFilters] = useState({
    name: '',
    venue: '',
    category: '',
    startDate: '',
    endDate: '',
    minPrice: '',
    maxPrice: '',
  });

  const fetchEvents = useCallback(async (activeFilters = {}) => {
    setLoading(true);
    setError('');
    try {
      const hasFilters = Object.values(activeFilters).some((v) => String(v).trim() !== '');
      let res;
      if (hasFilters) {
        const params = Object.fromEntries(
          Object.entries(activeFilters).filter(([, v]) => String(v).trim() !== '')
        );
        res = await apiClient.get('/events/search', { params });
      } else {
        res = await apiClient.get('/events');
      }
      setEvents(res.data.events || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchEvents(filters);
  };

  const handleReset = () => {
    const empty = {
      name: '',
      venue: '',
      category: '',
      startDate: '',
      endDate: '',
      minPrice: '',
      maxPrice: '',
    };
    setFilters(empty);
    fetchEvents(empty);
  };

  const handleBookingSuccess = (booking) => {
    setToast(
      `Ticket ${booking.ticketCode || ''} confirmed (${booking.tickets} seats) — ₹${booking.totalPrice.toFixed(2)}`
    );
    setTimeout(() => setToast(''), 5000);
    fetchEvents(filters);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-white">Upcoming Events</h1>
        <p className="mt-1 text-slate-400">
          Browse, filter, and reserve your seats before they sell out.
        </p>
      </div>

      {toast && (
        <div className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-300">
          {toast}
        </div>
      )}

      {/* Search & Filter Bar */}
      <form
        onSubmit={handleSearch}
        className="mb-8 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            placeholder="Search event name..."
            value={filters.name}
            onChange={(e) => setFilters({ ...filters, name: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <input
            type="text"
            placeholder="Venue..."
            value={filters.venue}
            onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <select
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat || 'all'} value={cat}>
                {cat ? cat.charAt(0).toUpperCase() + cat.slice(1) : 'All Categories'}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              placeholder="Min $"
              value={filters.minPrice}
              onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}
              className="w-1/2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <input
              type="number"
              min={0}
              placeholder="Max $"
              value={filters.maxPrice}
              onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
              className="w-1/2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <input
            type="date"
            aria-label="Start Date"
            value={filters.startDate}
            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-300 focus:border-indigo-500 focus:outline-none"
          />
          <input
            type="date"
            aria-label="End Date"
            value={filters.endDate}
            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-300 focus:border-indigo-500 focus:outline-none"
          />
          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 cursor-pointer"
            >
              <Search className="h-4 w-4" />
              Search
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/50"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-12 text-center">
          <p className="text-lg font-medium text-slate-300">No upcoming events found</p>
          <p className="mt-1 text-sm text-slate-500">
            Try adjusting your search filters or check back soon.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => {
            const isPast = new Date(ev.dateTime) <= new Date();
            const isSoldOut = ev.seatsAvailable <= 0;
            const disabled = isPast || isSoldOut;

            return (
              <div
                key={ev._id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-6 transition hover:border-indigo-500/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-semibold text-indigo-300">
                        {ev.category}
                      </span>
                      {ev.venueType && (
                        <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                          {ev.venueType === 'stadium_arena' ? 'Stadium/Arena' : 'Cinema/Hall'}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-xs text-slate-500">{ev.eventCode}</span>
                  </div>

                  <h2 className="mt-3 text-xl font-bold text-white">{ev.name}</h2>

                  <div className="mt-4 space-y-2 text-sm text-slate-400">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-slate-500" />
                      <span>{ev.venue}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-slate-500" />
                      <span>{new Date(ev.dateTime).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-slate-500" />
                      <span
                        className={
                          isSoldOut ? 'font-semibold text-rose-400' : 'text-slate-300'
                        }
                      >
                        {isSoldOut ? 'Sold Out' : `${ev.seatsAvailable} seats left`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-slate-800 pt-4">
                  <div>
                    <p className="text-xs text-slate-500">Ticket Price</p>
                    <p className="text-xl font-bold text-emerald-400">
                      ₹{Number(ev.ticketPrice).toFixed(2)}
                    </p>
                  </div>

                  {isAdmin ? (
                    <span className="rounded-xl border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-400">
                      Admin View Only
                    </span>
                  ) : (
                    <button
                      onClick={() => setSelectedEvent(ev)}
                      disabled={disabled}
                      className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
                    >
                      <Ticket className="h-4 w-4" />
                      {isPast ? 'Started' : isSoldOut ? 'Sold Out' : 'Book'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedEvent && (
        <BookModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onSuccess={handleBookingSuccess}
        />
      )}
    </div>
  );
}
