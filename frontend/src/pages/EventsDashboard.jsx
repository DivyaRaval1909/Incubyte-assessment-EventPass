import { useCallback, useEffect, useState } from 'react';
import { Search, SlidersHorizontal, MapPin, RotateCcw } from 'lucide-react';
import apiClient from '../api/client';
import BookModal from '../components/BookModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import Button from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { SkeletonRow } from '../components/ui/Skeleton';

const CATEGORIES = ['', 'concert', 'conference', 'sports', 'theatre'];

export default function EventsDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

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
      const res = hasFilters
        ? await apiClient.get('/events/search', {
            params: Object.fromEntries(
              Object.entries(activeFilters).filter(([, v]) => String(v).trim() !== '')
            ),
          })
        : await apiClient.get('/events');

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
    showToast(
      `Confirmed ${booking.ticketCode || ''} (${booking.tickets} seat${booking.tickets > 1 ? 's' : ''}) — ₹${booking.totalPrice.toFixed(2)}`
    );
    fetchEvents(filters);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-white">
            Upcoming Events
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {loading ? 'Loading schedule...' : `${events.length} upcoming event(s)`}
          </p>
        </div>
      </div>

      {/* Compact Filter Bar */}
      <form
        onSubmit={handleSearch}
        className="mb-6 rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400 dark:text-zinc-500" />
            <input
              type="text"
              placeholder="Search by event name..."
              value={filters.name}
              onChange={(e) => setFilters({ ...filters, name: e.target.value })}
              className="h-9 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-rose-600 focus:outline-none focus:ring-2 focus:ring-rose-600/15 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
          </div>

          <div className="w-full md:w-48">
            <Input
              type="text"
              placeholder="Venue..."
              value={filters.venue}
              onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
            />
          </div>

          <div className="w-full md:w-44">
            <Select
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value })}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat || 'all'} value={cat}>
                  {cat ? cat.charAt(0).toUpperCase() + cat.slice(1) : 'All categories'}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
            </Button>
            <Button type="submit">Search</Button>
            <Button type="button" variant="ghost" onClick={handleReset} title="Reset filters">
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {showAdvanced && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              label="From date"
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            />
            <Input
              label="To date"
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            />
            <Input
              label="Min price (₹)"
              type="number"
              min={0}
              placeholder="0"
              value={filters.minPrice}
              onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}
            />
            <Input
              label="Max price (₹)"
              type="number"
              min={0}
              placeholder="5000"
              value={filters.maxPrice}
              onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
            />
          </div>
        )}
      </form>

      {error && (
        <div className="mb-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Structured Hairline Event List */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        {loading ? (
          <div>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </div>
        ) : events.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              No upcoming events match your search
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Try clearing your filters or check back later.
            </p>
            <Button variant="secondary" size="sm" onClick={handleReset} className="mt-4">
              Reset filters
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {events.map((ev) => {
              const eventDate = new Date(ev.dateTime);
              const isPast = eventDate <= new Date();
              const isSoldOut = ev.seatsAvailable <= 0;
              const disabled = isPast || isSoldOut;

              const month = eventDate.toLocaleString('en-US', { month: 'short' }).toUpperCase();
              const day = String(eventDate.getDate()).padStart(2, '0');
              const time = eventDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

              return (
                <div
                  key={ev._id}
                  className="flex flex-col justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex w-12 shrink-0 flex-col items-center rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 text-center dark:border-zinc-800 dark:bg-zinc-950">
                      <span className="text-[10px] font-semibold tracking-wider text-rose-600 dark:text-rose-400">
                        {month}
                      </span>
                      <span className="text-base font-semibold leading-tight tabular-nums text-zinc-950 dark:text-white">
                        {day}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                          {ev.name}
                        </h2>
                        <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                          {ev.eventCode}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" />
                          {ev.venue}
                        </span>
                        <span>•</span>
                        <span>{time}</span>
                        <span>•</span>
                        <span className="capitalize">{ev.category}</span>
                        {ev.venueType && (
                          <>
                            <span>•</span>
                            <span>
                              {ev.venueType === 'stadium_arena' ? 'Stadium / Arena' : 'Cinema / Hall'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-6 border-t border-zinc-100 pt-3 dark:border-zinc-800/80 sm:justify-end sm:border-t-0 sm:pt-0">
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-semibold tabular-nums text-zinc-950 dark:text-white">
                        ₹{Number(ev.ticketPrice).toFixed(2)}
                      </p>
                      <p
                        className={`text-xs tabular-nums ${
                          isSoldOut
                            ? 'font-medium text-rose-600 dark:text-rose-400'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {isSoldOut ? 'Sold out' : `${ev.seatsAvailable.toLocaleString()} seats left`}
                      </p>
                    </div>

                    {isAdmin ? (
                      <span className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                        View only
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        disabled={disabled}
                        onClick={() => setSelectedEvent(ev)}
                        className="min-w-24"
                      >
                        {isPast ? 'Started' : isSoldOut ? 'Sold out' : 'Select seats'}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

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
