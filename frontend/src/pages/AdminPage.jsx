import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import apiClient from '../api/client';
import { useToast } from '../components/ui/Toast';
import Button from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';

const EMPTY_FORM = {
  eventCode: '',
  name: '',
  venue: '',
  venueType: 'cinema_hall',
  category: 'concert',
  dateTime: '',
  ticketPrice: '',
  seatsAvailable: '',
};

export default function AdminPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [seatTarget, setSeatTarget] = useState(null);
  const [seatsToAdd, setSeatsToAdd] = useState(10);
  const [error, setError] = useState('');

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/events?limit=100');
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const payload = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      venueType: form.venueType,
      category: form.category,
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice: Number(form.ticketPrice),
      seatsAvailable: Number.parseInt(form.seatsAvailable, 10),
    };

    try {
      if (editingId) {
        await apiClient.put(`/events/${editingId}`, payload);
        showToast('Event updated.');
        setEditingId(null);
      } else {
        await apiClient.post('/events', payload);
        showToast('Event created.');
      }
      setForm(EMPTY_FORM);
      setShowForm(false);
      fetchEvents();
    } catch (err) {
      setError(err.response?.data?.message || 'Operation failed');
    }
  };

  const startEdit = (ev) => {
    setEditingId(ev._id);
    setShowForm(true);
    const localDate = new Date(ev.dateTime);
    const isoLocal = new Date(localDate.getTime() - localDate.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);

    setForm({
      eventCode: ev.eventCode,
      name: ev.name,
      venue: ev.venue,
      venueType: ev.venueType || 'cinema_hall',
      category: ev.category,
      dateTime: isoLocal,
      ticketPrice: String(ev.ticketPrice),
      seatsAvailable: String(ev.seatsAvailable),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      await apiClient.delete(`/events/${id}`);
      showToast('Event deleted.');
      fetchEvents();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete event');
    }
  };

  const handleAddSeats = async (e) => {
    e.preventDefault();
    if (!seatTarget) return;
    setError('');
    try {
      await apiClient.post(`/events/${seatTarget._id}/add-seats`, {
        seats: Number.parseInt(seatsToAdd, 10),
      });
      showToast(`Added ${seatsToAdd} seats to ${seatTarget.name}`);
      setSeatTarget(null);
      setSeatsToAdd(10);
      fetchEvents();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add seats');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-white">
            Manage Events
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Create events, configure venue capacities, and manage seat inventory.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingId(null);
            setForm(EMPTY_FORM);
            setShowForm((v) => !v);
          }}
        >
          <Plus className="h-4 w-4" />
          {showForm ? 'Close form' : 'New event'}
        </Button>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Create / Edit Event Panel */}
      {(showForm || editingId) && (
        <form
          onSubmit={handleSubmit}
          className="mb-8 rounded-xl border border-zinc-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="mb-5 flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
              {editingId ? 'Edit event' : 'Create new event'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
                setShowForm(false);
              }}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              label="Event code"
              type="text"
              placeholder="CONF-2026"
              value={form.eventCode}
              onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
              required
            />
            <Input
              label="Event name"
              type="text"
              placeholder="Tech Summit 2026"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <Input
              label="Venue"
              type="text"
              placeholder="DY Patil Stadium"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              required
            />
            <Select
              label="Venue type"
              value={form.venueType}
              onChange={(e) => setForm({ ...form, venueType: e.target.value })}
            >
              <option value="cinema_hall">Cinemas &amp; Halls (150–500 seats)</option>
              <option value="stadium_arena">Stadium &amp; Arenas (&gt; 10,000 seats)</option>
            </Select>

            <Select
              label="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </Select>

            <Input
              label="Date & time"
              type="datetime-local"
              value={form.dateTime}
              onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
              required
            />

            <Input
              label="Ticket price (₹)"
              type="number"
              min={0}
              step="0.01"
              placeholder="250"
              value={form.ticketPrice}
              onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })}
              required
            />

            <Input
              label={
                form.venueType === 'stadium_arena' ? 'Seats (> 10,000)' : 'Seats (150 – 500)'
              }
              type="number"
              min={form.venueType === 'stadium_arena' ? 10001 : 150}
              max={form.venueType === 'cinema_hall' ? 500 : undefined}
              step={1}
              placeholder={form.venueType === 'stadium_arena' ? '15000' : '250'}
              value={form.seatsAvailable}
              onChange={(e) => setForm({ ...form, seatsAvailable: e.target.value })}
              required
            />
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <Button type="submit">{editingId ? 'Save changes' : 'Create event'}</Button>
          </div>
        </form>
      )}

      {/* Events Data Table */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    Loading events...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    No upcoming events found. Click &ldquo;New event&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr
                    key={ev._id}
                    className="transition-colors hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40"
                  >
                    <td className="px-4 py-3.5 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                      {ev.eventCode}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-zinc-950 dark:text-white">{ev.name}</p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {ev.venue} • <span className="capitalize">{ev.category}</span>
                        {ev.venueType && (
                          <span>
                            {' '}
                            • {ev.venueType === 'stadium_arena' ? 'Stadium/Arena' : 'Cinema/Hall'}
                          </span>
                        )}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                      {new Date(ev.dateTime).toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold tabular-nums text-zinc-950 dark:text-white">
                      ₹{Number(ev.ticketPrice).toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                      {ev.seatsAvailable.toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setSeatTarget(ev)}
                          title="Add seats"
                        >
                          + Seats
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => startEdit(ev)}
                          title="Edit event"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleDelete(ev._id)}
                          title="Delete event"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Seats Modal */}
      {seatTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-zinc-950 dark:text-white">Add seats</h3>
              <button
                onClick={() => setSeatTarget(null)}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {seatTarget.name} • Currently {seatTarget.seatsAvailable.toLocaleString()} seats
            </p>
            <form onSubmit={handleAddSeats} className="mt-4 space-y-4">
              <Input
                label="Additional seats"
                type="number"
                min={1}
                step={1}
                value={seatsToAdd}
                onChange={(e) => setSeatsToAdd(e.target.value)}
                required
              />
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setSeatTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit">Add seats</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
